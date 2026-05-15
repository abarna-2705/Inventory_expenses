import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { inventoryAPI } from '../../services/api';
import { fetchPurchaseOrders } from './procurementSlice';

// Async thunks
export const fetchInventory = createAsyncThunk(
  'inventory/fetchInventory',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await inventoryAPI.getItems(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch inventory');
    }
  }
);

export const addItem = createAsyncThunk(
  'inventory/addItem',
  async (itemData, { rejectWithValue }) => {
    try {
      const response = await inventoryAPI.createItem(itemData);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to add item');
    }
  }
);

export const updateItem = createAsyncThunk(
  'inventory/updateItem',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const response = await inventoryAPI.updateItem(id, data);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update item');
    }
  }
);

export const deleteItem = createAsyncThunk(
  'inventory/deleteItem',
  async (id, { rejectWithValue }) => {
    try {
      await inventoryAPI.deleteItem(id);
      return id;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to delete item');
    }
  }
);

export const fetchCategories = createAsyncThunk(
  'inventory/fetchCategories',
  async (_, { rejectWithValue }) => {
    try {
      const response = await inventoryAPI.getCategories();
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch categories');
    }
  }
);

export const fetchUnits = createAsyncThunk(
  'inventory/fetchUnits',
  async (_, { rejectWithValue }) => {
    try {
      const response = await inventoryAPI.getUnits();
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch units');
    }
  }
);

export const fetchInventoryAnalytics = createAsyncThunk(
  'inventory/fetchInventoryAnalytics',
  async (_, { rejectWithValue }) => {
    try {
      const response = await inventoryAPI.getAnalytics();
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to load inventory analytics');
    }
  }
);

export const fetchMonthlyPurchaseOrders = createAsyncThunk(
  'inventory/fetchMonthlyPurchaseOrders',
  async (year, { rejectWithValue }) => {
    try {
      const response = await inventoryAPI.getMonthlyPurchaseOrders(year);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to load Purchase orders monthly'
      );
    }
  }
);

export const fetchTopItemsByValue = createAsyncThunk(
  'inventory/fetchTopItemsByValue',
  async (_, { rejectWithValue }) => {
    try {
      const res = await inventoryAPI.getTopItemsByValue();
      return res.data.data;
    } catch {
      return rejectWithValue('Failed to load top items');
    }
  }
);

export const fetchQuotedPriceByDepartment = createAsyncThunk(
  'analytics/fetchQuotedPriceByDepartment',
  async (_, { rejectWithValue }) => {
    try {
      const res = await inventoryAPI.getQuotedPriceByDepartment();
      return res.data.data;
    } catch {
      return rejectWithValue('Failed to load department analytics');
    }
  }
);


export const fetchAssetYearly = createAsyncThunk(
  'analytics/fetchAssetYearly',
  async (_, { rejectWithValue }) => {
    try {
      const res = await inventoryAPI.getAssetYearly();
      return res.data.data;
    } catch {
      return rejectWithValue('Failed to load asset yearly analytics');
    }
  }
);

export const fetchAssetMonthly = createAsyncThunk(
  'analytics/fetchAssetMonthly',
  async (year, { rejectWithValue }) => {
    try {
      const res = await inventoryAPI.getAssetMonthly(year);
      return res.data.data;
    } catch {
      return rejectWithValue('Failed to load asset monthly analytics');
    }
  }
);

export const fetchAssetsByStation = createAsyncThunk(
  'analytics/fetchAssetsByStation',
  async (_, { rejectWithValue }) => {
    try {
      const res = await inventoryAPI.getAssetsByStation();
      return res.data.data;
    } catch {
      return rejectWithValue('Failed to load station assets');
    }
  }
);

export const fetchCategoryModels = createAsyncThunk(
  'analytics/fetchCategoryModels',
  async (_, { rejectWithValue }) => {
    try {
      const res = await inventoryAPI.getCategoryModels();
      return res.data.data;
    } catch {
      return rejectWithValue('Failed to load category models');
    }
  }
);

export const fetchMonthlyApprovedPOCost = createAsyncThunk(
  'analytics/fetchMonthlyApprovedPOCost',
  async (_, { rejectWithValue }) => {
    try {
      const res = await inventoryAPI.getMonthlyApprovedPOCost();
      return res.data.data;
    } catch {
      return rejectWithValue('Failed to load purchase order analytics');
    }
  }
);
export const fetchTopQuotedPR = createAsyncThunk(
  'analytics/fetchTopQuotedPR',
  async (_, { rejectWithValue }) => {
    try {
      const res = await inventoryAPI.getTopQuotedPR();
      return res.data.data;
    } catch {
      return rejectWithValue('Failed to load top quoted purchase requests');
    }
  }
);

export const fetchIndiaWiseSupplier = createAsyncThunk(
  'analytics/fetchIndiaWiseSupplier',
  async (_, { rejectWithValue }) => {
    try {
      const res = await inventoryAPI.getIndiaWideSupplier();
      return res.data.data;
    } catch {
      return rejectWithValue('Failed to load top quoted purchase requests');
    }
  }
);

export const fetchInvoicePayment = createAsyncThunk(
  'analytics/fetchInvoicePayment',
  async (_, { rejectWithValue }) => {
    try {
      const res = await inventoryAPI.getInvoicePayment();
      return res.data.data;
    } catch {
      return rejectWithValue('Failed to load top invoice payment ');
    }
  }
);

// export const fetchMonthlyPurchaseOrders = (year) => async (dispatch) => {
//   dispatch({ type: 'FETCH_MONTHLY_PO_REQUEST' });

//   try {
//     const res = await inventoryAPI.getMonthlyPurchaseOrders(year);

//     dispatch({
//       type: 'FETCH_MONTHLY_PO_SUCCESS',
//       payload: res.data.data
//     });
//   } catch (error) {
//     dispatch({
//       type: 'FETCH_MONTHLY_PO_FAILURE',
//       payload: error.message
//     });
//   }
// };


const initialState = {
  items: [],
  monthly: [],
  topItems: [],
  categories: [],
  quotedPriceByDepartment: [],
  assetYearly: [],
  assetMonthly: [],
  stationAssets: [],
  categoryAssets: [],
  monthlyPOCost: [],
  topQuotedPR: [],supplierWorldData:[],invoicePayment:[],
  units: [],
  loading: false,
  error: null,
  analytics: null,
  analyticsLoading: false,
  analyticsError: null,
  pagination: {
    currentPage: 1,
    totalItems: 0,
    totalPages: 0,
    limit: 10,
  },
};

const inventorySlice = createSlice({
  name: 'inventory',
  initialState,
  reducers: {
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch Inventory
      .addCase(fetchInventory.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchInventory.fulfilled, (state, action) => {
        state.loading = false;
        const payload = action.payload?.data || {};
        state.items = payload.items || [];
        state.pagination = payload.pagination || state.pagination;
      })
      .addCase(fetchInventory.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchMonthlyPurchaseOrders.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMonthlyPurchaseOrders.fulfilled, (state, action) => {
        state.loading = false;
        state.monthly = action.payload?.monthlyPurchaseOrders || [];
      })
      .addCase(fetchMonthlyPurchaseOrders.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchTopItemsByValue.fulfilled, (state, action) => {
        state.topItems = action.payload || [];
      })

      .addCase(fetchQuotedPriceByDepartment.fulfilled, (state, action) => {
        state.quotedPriceByDepartment = action.payload || [];
      })
      .addCase(fetchAssetYearly.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchAssetYearly.fulfilled, (state, action) => {
        state.loading = false;
        state.assetYearly = action.payload || [];
      })
      .addCase(fetchAssetMonthly.fulfilled, (state, action) => {
        state.assetMonthly = action.payload || [];
      })
      .addCase(fetchAssetYearly.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchAssetsByStation.fulfilled, (state, action) => {
        state.stationAssets = action.payload || [];
      })
      .addCase(fetchCategoryModels.fulfilled, (state, action) => {
        state.categoryAssets = action.payload || [];
      })
      .addCase(fetchMonthlyApprovedPOCost.fulfilled, (state, action) => {
        state.monthlyPOCost = action.payload || [];
      })
      .addCase(fetchTopQuotedPR.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchTopQuotedPR.fulfilled, (state, action) => {
        state.loading = false;
        state.topQuotedPR = action.payload || [];
      })
      .addCase(fetchTopQuotedPR.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(fetchIndiaWiseSupplier.fulfilled, (state, action) => {
        state.supplierWorldData = action.payload || [];
      })
      .addCase(fetchInvoicePayment.fulfilled, (state, action) => {
        state.invoicePayment = action.payload || [];
      })
      // Add Item
      .addCase(addItem.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(addItem.fulfilled, (state, action) => {
        state.loading = false;
        const newItem = action.payload?.item;
        if (newItem) {
          state.items.unshift(newItem);
          if (state.pagination?.totalItems !== undefined) {
            state.pagination.totalItems += 1;
          }
        }
      })
      .addCase(addItem.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Update Item
      .addCase(updateItem.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateItem.fulfilled, (state, action) => {
        state.loading = false;
        const updatedItem = action.payload?.item;
        if (updatedItem) {
          const index = state.items.findIndex(item => item.id === updatedItem.id);
          if (index !== -1) {
            state.items[index] = updatedItem;
          }
        }
      })
      .addCase(updateItem.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Delete Item
      .addCase(deleteItem.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteItem.fulfilled, (state, action) => {
        state.loading = false;
        state.items = state.items.filter(item => item.id !== action.payload);
        if (state.pagination?.totalItems !== undefined) {
          state.pagination.totalItems = Math.max(0, state.pagination.totalItems - 1);
        }
      })
      .addCase(deleteItem.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Fetch Categories
      .addCase(fetchCategories.fulfilled, (state, action) => {
        state.categories = action.payload?.categories || [];
      })
      // Fetch Units
      .addCase(fetchUnits.fulfilled, (state, action) => {
        state.units = action.payload?.units || [];
      })
      // Fetch Analytics
      .addCase(fetchInventoryAnalytics.pending, (state) => {
        state.analyticsLoading = true;
        state.analyticsError = null;
      })
      .addCase(fetchInventoryAnalytics.fulfilled, (state, action) => {
        state.analyticsLoading = false;
        state.analytics = action.payload;
      })
      .addCase(fetchInventoryAnalytics.rejected, (state, action) => {
        state.analyticsLoading = false;
        state.analyticsError = action.payload;
      });
  },
});

export const { setLoading, setError, clearError } = inventorySlice.actions;
export default inventorySlice.reducer;