import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { supplierAPI } from '../../services/api';

export const fetchSuppliers = createAsyncThunk(
  'suppliers/fetchSuppliers',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await supplierAPI.getSuppliers(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch suppliers');
    }
  }
);

export const fetchInvoices = createAsyncThunk(
  'suppliers/fetchInvoices',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await supplierAPI.getInvoices(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch invoices');
    }
  }
);



export const createSupplier = createAsyncThunk(
  'suppliers/createSupplier',
  async (supplierData, { rejectWithValue }) => {
    try {
      const response = await supplierAPI.createSupplier(supplierData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to create supplier');
    }
  }
);

export const updateSupplier = createAsyncThunk(
  'suppliers/updateSupplier',
  async ({ id, supplierData }, { rejectWithValue }) => {
    try {
      const response = await supplierAPI.updateSupplier(id, supplierData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update supplier');
    }
  }
);

export const deleteSupplier = createAsyncThunk(
  'suppliers/deleteSupplier',
  async (id, { rejectWithValue }) => {
    try {
      await supplierAPI.deleteSupplier(id);
      return id;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to delete supplier');
    }
  }
);

export const permanentDeleteSupplier = createAsyncThunk(
  'suppliers/permanentDeleteSupplier',
  async (id, { rejectWithValue }) => {
    try {
      await supplierAPI.permanentDeleteSupplier(id);
      return id;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to permanently delete supplier');
    }
  }
);

export const approveSupplier = createAsyncThunk(
  'suppliers/approveSupplier',
  async (id, { rejectWithValue }) => {
    try {
      const response = await supplierAPI.approveSupplier(id);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to approve supplier');
    }
  }
);

export const rejectSupplier = createAsyncThunk(
  'suppliers/rejectSupplier',
  async (id, { rejectWithValue }) => {
    try {
      await supplierAPI.rejectSupplier(id);
      return id;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to reject supplier');
    }
  }
);

export const sendSupplierPendingReason = createAsyncThunk(
  'suppliers/sendSupplierPendingReason',
  async ({ id, pendingReason }, { rejectWithValue }) => {
    try {
      const response = await supplierAPI.sendPendingReason(id, { pendingReason });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to save pending reason');
    }
  }
);

export const fetchPoItems = createAsyncThunk(
  'suppliers/fetchPoItems',
  async (_, { rejectWithValue }) => {
    try {
      const response = await supplierAPI.getAllPoItems();
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch PO items');
    }
  }
);

export const fetchSupDepartment = createAsyncThunk(
  'suppliers/fetchSupDepartment',
  async (_, { rejectWithValue }) => {
    try {
      const response = await supplierAPI.getSupDepartment();
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch supplier departments');
    }
  }
)

export const fetchSupplierCategories = createAsyncThunk(
  'suppliers/fetchSupplierCategories',
  async (_, { rejectWithValue }) => {
    try {
      const response = await supplierAPI.getSupplierCategories();
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch supplier categories');
    }
  }
);

const initialState = {
  suppliers: [],
  loading: false,
  error: null,
  pagination: {
    currentPage: 1,
    totalSuppliers: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  },
  poItems: [],
  supDepartment: [],
  supplierCategories: [],
  invoices: [],
};

const supplierSlice = createSlice({
  name: 'suppliers',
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
    resetSuppliers: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSuppliers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSuppliers.fulfilled, (state, action) => {
        state.loading = false;
        const payload = action.payload?.data || {};
        state.suppliers = payload.suppliers || [];
        state.pagination = payload.pagination || state.pagination;
      })
      .addCase(fetchSuppliers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      .addCase(createSupplier.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createSupplier.fulfilled, (state, action) => {
        state.loading = false;
        const newSupplier = action.payload?.data?.supplier;
        if (newSupplier) {
          state.suppliers = [newSupplier, ...state.suppliers];
          if (state.pagination?.totalSuppliers !== undefined) {
            state.pagination.totalSuppliers += 1;
          }
        }
      })
      .addCase(createSupplier.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(updateSupplier.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateSupplier.fulfilled, (state, action) => {
        state.loading = false;
        const updatedSupplier = action.payload?.data?.supplier;
        if (updatedSupplier) {
          state.suppliers = state.suppliers.map((s) =>
            s.id === updatedSupplier.id ? updatedSupplier : s
          );
        }
      })
      .addCase(updateSupplier.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(deleteSupplier.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteSupplier.fulfilled, (state, action) => {
        state.loading = false;
        const deletedId = action.payload;
        state.suppliers = state.suppliers.filter((supplier) => supplier.id !== deletedId);
        if (state.pagination?.totalSuppliers !== undefined) {
          state.pagination.totalSuppliers = Math.max(0, state.pagination.totalSuppliers - 1);
        }
      })
      .addCase(deleteSupplier.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(permanentDeleteSupplier.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(permanentDeleteSupplier.fulfilled, (state, action) => {
        state.loading = false;
        const deletedId = action.payload;
        state.suppliers = state.suppliers.filter((supplier) => supplier.id !== deletedId);
        if (state.pagination?.totalSuppliers !== undefined) {
          state.pagination.totalSuppliers = Math.max(0, state.pagination.totalSuppliers - 1);
        }
      })
      .addCase(permanentDeleteSupplier.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(approveSupplier.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(approveSupplier.fulfilled, (state, action) => {
        state.loading = false;
        const updatedSupplier = action.payload?.data?.supplier;
        if (updatedSupplier) {
          state.suppliers = state.suppliers.map((s) =>
            s.id === updatedSupplier.id ? updatedSupplier : s
          );
        }
      })
      .addCase(approveSupplier.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(sendSupplierPendingReason.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(sendSupplierPendingReason.fulfilled, (state, action) => {
        state.loading = false;
        const updatedSupplier = action.payload?.data?.supplier;
        if (updatedSupplier) {
          state.suppliers = state.suppliers.map((s) =>
            s.id === updatedSupplier.id ? updatedSupplier : s
          );
        }
      })
      .addCase(sendSupplierPendingReason.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(rejectSupplier.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(rejectSupplier.fulfilled, (state, action) => {
        state.loading = false;
        state.suppliers = state.suppliers.filter((s) => s.id !== action.payload);
      })
      .addCase(rejectSupplier.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchPoItems.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPoItems.fulfilled, (state, action) => {
        state.loading = false;
        state.poItems = action.payload?.data?.allpoItem || [];
      })
      .addCase(fetchPoItems.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchSupDepartment.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSupDepartment.fulfilled, (state, action) => {
        state.loading = false;
        state.supDepartment = action.payload?.data?.supDepartment || [];
      })
      .addCase(fetchSupDepartment.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchSupplierCategories.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSupplierCategories.fulfilled, (state, action) => {
        state.loading = false;
        state.supplierCategories = action.payload?.data?.supplierCategories || [];
      })
      .addCase(fetchSupplierCategories.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchInvoices.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchInvoices.fulfilled, (state, action) => {
        state.loading = false;
        state.invoices = action.payload?.data?.invoices || [];
      })
      .addCase(fetchInvoices.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { setLoading, setError, clearError, resetSuppliers } = supplierSlice.actions;
export default supplierSlice.reducer;