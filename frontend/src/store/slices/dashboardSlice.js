import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { dashboardAPI, inventoryAPI } from '../../services/api';

// Async thunks
export const fetchOverview = createAsyncThunk(
  'dashboard/fetchOverview',
  async (_, { rejectWithValue }) => {
    try {
      const response = await dashboardAPI.getOverview();
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch overview');
    }
  }
);

export const fetchInventorySummary = createAsyncThunk(
  'dashboard/fetchInventorySummary',
  async (_, { rejectWithValue }) => {
    try {
      const response = await dashboardAPI.getInventorySummary();
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch inventory summary');
    }
  }
);

export const fetchAssetsStationWise = createAsyncThunk(
  'dashboard/fetchAssetsStationWise',
  async (_, { rejectWithValue }) => {
    try {
      const response = await dashboardAPI.getStationWiseAssets();
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch Station wise Assets');
    }
  }
)

export const fetchProcurementSummary = createAsyncThunk(
  'dashboard/fetchProcurementSummary',
  async (_, { rejectWithValue }) => {
    try {
      const response = await dashboardAPI.getProcurementSummary();
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch procurement summary');
    }
  }
);

export const fetchMonthlyAnalytics = createAsyncThunk(
  'dashboard/fetchMonthlyAnalytics',
  async (year, { rejectWithValue }) => {
    try {
      const currentYear = year || new Date().getFullYear();
      const [poCosts, prCounts] = await Promise.all([
        inventoryAPI.getMonthlyApprovedPOCost(currentYear),
        inventoryAPI.getMonthlyPurchaseRequests(currentYear)
      ]);
      return { 
        poCosts: poCosts.data.data, 
        prCounts: prCounts.data.data 
      };
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch monthly analytics');
    }
  }
);

export const fetchAlerts = createAsyncThunk(
  'dashboard/fetchAlerts',
  async (_, { rejectWithValue }) => {
    try {
      const response = await dashboardAPI.getAlerts();
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch alerts');
    }
  }
);

export const fetchFinancialSummary = createAsyncThunk(
  'dashboard/fetchFinancialSummary',
  async (_, { rejectWithValue }) => {
    try {
      const response = await dashboardAPI.getFinancialSummary();
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch financial summary');
    }
  }
);

export const fetchSupplierPerformance = createAsyncThunk(
  'dashboard/fetchSupplierPerformance',
  async (_, { rejectWithValue }) => {
    try {
      const response = await dashboardAPI.getSupplierPerformance();
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch supplier performance');
    }
  }
);

export const fetchDepartmentSpending = createAsyncThunk(
  'dashboard/fetchDepartmentSpending',
  async (_, { rejectWithValue }) => {
    try {
      const response = await dashboardAPI.getDepartmentSpending();
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch department spending');
    }
  }
);

export const fetchQuickStats = createAsyncThunk(
  'dashboard/fetchQuickStats',
  async (_, { rejectWithValue }) => {
    try {
      const response = await dashboardAPI.getQuickStats();
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch quick stats');
    }
  }
);

export const fetchRecentAssets = createAsyncThunk(
  'dashboard/fetchRecentAssets',
  async (_, { rejectWithValue }) => {
    try {
      const response = await dashboardAPI.getRecentAssets();
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch recent assets');
    }
  }
);

export const fetchMonthlyReceivedProducts = createAsyncThunk(
  'dashboard/fetchMonthlyReceivedProducts',
  async (year, { rejectWithValue }) => {
    try {
      const currentYear = year || new Date().getFullYear();
      const response = await dashboardAPI.getMonthlyReceivedProducts(currentYear);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch monthly received products');
    }
  }
);

// Combined dashboard data fetch
export const fetchDashboardData = createAsyncThunk(
  'dashboard/fetchDashboardData',
  async (year, { dispatch, rejectWithValue }) => {
    try {
      const currentYear = year || new Date().getFullYear();
      // Fetch all dashboard data components
      const results = await Promise.allSettled([
        dispatch(fetchOverview()),
        dispatch(fetchInventorySummary()),
        dispatch(fetchAssetsStationWise()),
        dispatch(fetchProcurementSummary()),
        dispatch(fetchAlerts()),
        dispatch(fetchMonthlyAnalytics(currentYear)),
        dispatch(fetchQuickStats()),
        dispatch(fetchDepartmentSpending()),
        dispatch(fetchSupplierPerformance()),
        dispatch(fetchRecentAssets()),
        dispatch(fetchMonthlyReceivedProducts(currentYear))
      ]);

      // Return combined data
      return {
        overview: results[0].status === 'fulfilled' ? results[0].value.payload : null,
        inventory: results[1].status === 'fulfilled' ? results[1].value.payload : null,
        analyticsData: results[2].status === 'fulfilled' ? results[2].value.payload : null,
        procurement: results[3].status === 'fulfilled' ? results[3].value.payload : null,
        alerts: results[4].status === 'fulfilled' ? results[4].value.payload : null,
        monthlyAnalytics: results[5].status === 'fulfilled' ? results[5].value.payload : null,
        quickStats: results[6].status === 'fulfilled' ? results[6].value.payload : null,
        departmentSpending: results[7].status === 'fulfilled' ? results[7].value.payload : null,
        supplierPerformance: results[8].status === 'fulfilled' ? results[8].value.payload : null,
        recentAssets: results[9].status === 'fulfilled' ? results[9].value.payload : null,
        monthlyReceivedProducts: results[10].status === 'fulfilled' ? results[10].value.payload : null,
      };
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to fetch dashboard data');
    }
  }
);

const initialState = {
  overview: {
    kpis: {},
    loading: false,
    error: null,
  },
  inventorySummary: {
    data: {},
    loading: false,
    error: null,
  },
  analyticsData: {
    data: {},
    loading: false,
    error: null,
  },
  procurementSummary: {
    data: {},
    loading: false,
    error: null,
  },
  alerts: {
    data: {},
    loading: false,
    error: null,
  },
  monthlyAnalytics: {
    data: { poCosts: [], prCounts: [] },
    loading: false,
    error: null,
  },
  financialSummary: {
    data: { agingPayables: [], cashOutflow: [], projectedOutflow: [] },
    loading: false,
    error: null,
  },
  supplierPerformance: {
    data: { topRatedSuppliers: [], deliveryPerformance: [], spendingDistribution: [], avgLeadTime: 0 },
    loading: false,
    error: null,
  },
  departmentSpending: {
    data: [],
    loading: false,
    error: null,
  },
  quickStats: {
    data: { today: {}, thisMonth: {} },
    loading: false,
    error: null,
  },
  recentAssets: {
    data: [],
    loading: false,
    error: null,
  },
  monthlyReceivedProducts: {
    data: [],
    loading: false,
    error: null,
  },
  mockMode: false,
};

const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState,
  reducers: {
    clearErrors: (state) => {
      state.overview.error = null;
      state.inventorySummary.error = null;
      state.analyticsData.error = null;
      state.procurementSummary.error = null;
      state.alerts.error = null;
      state.monthlyAnalytics.error = null;
      state.financialSummary.error = null;
      state.supplierPerformance.error = null;
      state.departmentSpending.error = null;
      state.quickStats.error = null;
    },
    toggleMockMode: (state) => {
      state.mockMode = !state.mockMode;
    }
  },
  extraReducers: (builder) => {
    builder
      // Overview
      .addCase(fetchOverview.pending, (state) => {
        state.overview.loading = true;
        state.overview.error = null;
      })
      .addCase(fetchOverview.fulfilled, (state, action) => {
        state.overview.loading = false;
        state.overview.kpis = action.payload.kpis;
      })
      .addCase(fetchOverview.rejected, (state, action) => {
        state.overview.loading = false;
        state.overview.error = action.payload;
      })
      // Inventory Summary
      .addCase(fetchInventorySummary.pending, (state) => {
        state.inventorySummary.loading = true;
        state.inventorySummary.error = null;
      })
      .addCase(fetchInventorySummary.fulfilled, (state, action) => {
        state.inventorySummary.loading = false;
        state.inventorySummary.data = action.payload;
      })
      .addCase(fetchInventorySummary.rejected, (state, action) => {
        state.inventorySummary.loading = false;
        state.inventorySummary.error = action.payload;
      })

      // Station wise Assets
      .addCase(fetchAssetsStationWise.pending, (state) => {
        state.analyticsData.loading = true;
        state.analyticsData.error = null;
      })
      .addCase(fetchAssetsStationWise.fulfilled, (state, action) => {
        state.analyticsData.loading = false;
        state.analyticsData.data = action.payload;
      })
      .addCase(fetchAssetsStationWise.rejected, (state, action) => {
        state.analyticsData.loading = false;
        state.analyticsData.error = action.payload;
      })

      // Procurement Summary
      .addCase(fetchProcurementSummary.pending, (state) => {
        state.procurementSummary.loading = true;
        state.procurementSummary.error = null;
      })
      .addCase(fetchProcurementSummary.fulfilled, (state, action) => {
        state.procurementSummary.loading = false;
        state.procurementSummary.data = action.payload;
      })
      .addCase(fetchProcurementSummary.rejected, (state, action) => {
        state.procurementSummary.loading = false;
        state.procurementSummary.error = action.payload;
      })
      // Alerts
      .addCase(fetchAlerts.pending, (state) => {
        state.alerts.loading = true;
        state.alerts.error = null;
      })
      .addCase(fetchAlerts.fulfilled, (state, action) => {
        state.alerts.loading = false;
        state.alerts.data = action.payload;
      })
      .addCase(fetchAlerts.rejected, (state, action) => {
        state.alerts.loading = false;
        state.alerts.error = action.payload;
      })
      // Monthly Analytics
      .addCase(fetchMonthlyAnalytics.pending, (state) => {
        state.monthlyAnalytics.loading = true;
        state.monthlyAnalytics.error = null;
      })
      .addCase(fetchMonthlyAnalytics.fulfilled, (state, action) => {
        state.monthlyAnalytics.loading = false;
        state.monthlyAnalytics.data = action.payload;
      })
      .addCase(fetchMonthlyAnalytics.rejected, (state, action) => {
        state.monthlyAnalytics.loading = false;
        state.monthlyAnalytics.error = action.payload;
      })
      // Financial Summary
      .addCase(fetchFinancialSummary.pending, (state) => {
        state.financialSummary.loading = true;
        state.financialSummary.error = null;
      })
      .addCase(fetchFinancialSummary.fulfilled, (state, action) => {
        state.financialSummary.loading = false;
        state.financialSummary.data = action.payload;
      })
      .addCase(fetchFinancialSummary.rejected, (state, action) => {
        state.financialSummary.loading = false;
        state.financialSummary.error = action.payload;
      })
      // Supplier Performance
      .addCase(fetchSupplierPerformance.pending, (state) => {
        state.supplierPerformance.loading = true;
        state.supplierPerformance.error = null;
      })
      .addCase(fetchSupplierPerformance.fulfilled, (state, action) => {
        state.supplierPerformance.loading = false;
        state.supplierPerformance.data = action.payload;
      })
      .addCase(fetchSupplierPerformance.rejected, (state, action) => {
        state.supplierPerformance.loading = false;
        state.supplierPerformance.error = action.payload;
      })
      // Department Spending
      .addCase(fetchDepartmentSpending.pending, (state) => {
        state.departmentSpending.loading = true;
        state.departmentSpending.error = null;
      })
      .addCase(fetchDepartmentSpending.fulfilled, (state, action) => {
        state.departmentSpending.loading = false;
        state.departmentSpending.data = action.payload;
      })
      .addCase(fetchDepartmentSpending.rejected, (state, action) => {
        state.departmentSpending.loading = false;
        state.departmentSpending.error = action.payload;
      })
      // Quick Stats
      .addCase(fetchQuickStats.pending, (state) => {
        state.quickStats.loading = true;
        state.quickStats.error = null;
      })
      .addCase(fetchQuickStats.fulfilled, (state, action) => {
        state.quickStats.loading = false;
        state.quickStats.data = action.payload;
      })
      .addCase(fetchQuickStats.rejected, (state, action) => {
        state.quickStats.loading = false;
        state.quickStats.error = action.payload;
      })
      // Recent Assets
      .addCase(fetchRecentAssets.pending, (state) => {
        state.recentAssets.loading = true;
        state.recentAssets.error = null;
      })
      .addCase(fetchRecentAssets.fulfilled, (state, action) => {
        state.recentAssets.loading = false;
        state.recentAssets.data = action.payload;
      })
      .addCase(fetchRecentAssets.rejected, (state, action) => {
        state.recentAssets.loading = false;
        state.recentAssets.error = action.payload;
      })
      // Monthly Received Products
      .addCase(fetchMonthlyReceivedProducts.pending, (state) => {
        state.monthlyReceivedProducts.loading = true;
        state.monthlyReceivedProducts.error = null;
      })
      .addCase(fetchMonthlyReceivedProducts.fulfilled, (state, action) => {
        state.monthlyReceivedProducts.loading = false;
        state.monthlyReceivedProducts.data = action.payload;
      })
      .addCase(fetchMonthlyReceivedProducts.rejected, (state, action) => {
        state.monthlyReceivedProducts.loading = false;
        state.monthlyReceivedProducts.error = action.payload;
      });
  },
});

export const { clearErrors, toggleMockMode } = dashboardSlice.actions;
export default dashboardSlice.reducer;