import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api, { procurementAPI } from '../../services/api';

// Async thunks
export const fetchProcurementData = createAsyncThunk(
  'procurement/fetchProcurementData',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      // Fetch both purchase requests and orders
      const [prResponse, poResponse] = await Promise.all([
        dispatch(fetchPurchaseRequests()),
        dispatch(fetchPurchaseOrders())
      ]);

      return {
        purchaseRequests: prResponse.payload,
        purchaseOrders: poResponse.payload,

      };
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to fetch procurement data');
    }
  }
);

export const fetchProcurementWorkflow = createAsyncThunk(
  'procurement/fetchProcurementWorkflow',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      // Fetch both purchase requests and orders
      const [prResponse] = await Promise.all([
        dispatch(fetchPurchaseRequestsForWorkflow()),
      ]);

      return {
        purchaseRequests: prResponse.payload,
      };
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to fetch procurement data workflow');
    }
  }
);

export const fetchPurchaseRequests = createAsyncThunk(
  'procurement/fetchPurchaseRequests',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.getPurchaseRequests(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch purchase requests');
    }
  }
);

export const fetchPurchaseRequestsForWorkflow = createAsyncThunk(
  'procurement/fetchPurchaseRequestsForWorkflow',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.getPurchaseRequestsForWorkflow(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch purchase requests for workflow');
    }
  }
);

export const fetchPurchaseRequestsAllQuotes = createAsyncThunk(
  'procurement/fetchPurchaseRequestsAllQuotes',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.getPurchaseRequestsAllQuotes(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch purchase requests all quotes');
    }
  }
);

export const fetchPurchaseOrders = createAsyncThunk(
  'procurement/fetchPurchaseOrders',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.getPurchaseOrders(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch purchase orders');
    }
  }
);


export const fetchProducts = createAsyncThunk(
  'procurement/fetchProducts',
  async (_, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.getProducts();
      return response.data.data; // 👈 return array directly
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to fetch products'
      );
    }
  }
);

export const fetchPurchaseRequestApprovers = createAsyncThunk(
  'procurement/fetchPurchaseRequestApprovers',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.getPurchaseRequestApprovers(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch approvers');
    }
  }
);


export const createPurchaseRequest = createAsyncThunk(
  'procurement/createPurchaseRequest',
  async (prData, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.createPurchaseRequest(prData);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to create purchase request');
    }
  }
);

export const createProductsToReceived = createAsyncThunk(
  "products/createProductsToReceived",
  async (formData, { rejectWithValue }) => {
    try {

      const response = await api.post(
        "/procurement/products-to-received",
        formData
      );

      return response.data;

    } catch (error) {

      return rejectWithValue(
        error.response?.data || { message: "Server error" }
      );

    }
  }
);

export const submitPurchaseRequest = createAsyncThunk(
  'procurement/submitPurchaseRequest',
  async ({ id, approverIds } = {}, { rejectWithValue }) => {
    try {
      const payload = Array.isArray(approverIds) ? { approverIds } : {};
      const response = await procurementAPI.submitPurchaseRequest(id, payload);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to submit purchase request');
    }
  }
);

export const submitPurchaseOrder = createAsyncThunk(
  'procurement/submitPurchaseOrder',
  async ({ id, approverIds } = {}, { rejectWithValue }) => {
    try {
      const payload = Array.isArray(approverIds) ? { approverIds } : {};
      const response = await procurementAPI.submitPurchaseOrder(id, payload);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to submit purchase order');
    }
  }
);

export const updatePurchaseRequest = createAsyncThunk(
  'procurement/updatePurchaseRequest',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.updatePurchaseRequest(id, data);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update purchase request');
    }
  }
);

export const approvePurchaseRequest = createAsyncThunk(
  'procurement/approvePurchaseRequest',
  async (id, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.approvePurchaseRequest(id);
      return response.data.data.purchaseRequest;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to approve purchase request');
    }
  }
);

export const approveQuote = createAsyncThunk(
  'procurement/approveQuote',
  async ({ prId, quoteNumber, reason, price }, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.approveQuote(prId, quoteNumber, reason, price);
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to approve quote'
      );
    }
  }
);

export const deleteQuote = createAsyncThunk(
  'procurement/deleteQuote',
  async ({ prId, quoteNumber }, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.deleteQuote(prId, quoteNumber);
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to delete quote'
      );
    }
  }
);

export const approvePurchaseOrder = createAsyncThunk(
  'procurement/approvePurchaseOrder',
  async (id, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.approvePurchaseOrder(id);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to approve purchase order');
    }
  }
);

export const updatePurchaseOrderStatus = createAsyncThunk(
  'procurement/updatePurchaseOrderStatus',
  async ({ id, status }) => {
    const response = await procurementAPI.updatePurchaseOrderStatus(
      id,
      { status }
    );
    return response.data.data;
  }
);

export const rejectPurchaseRequest = createAsyncThunk(
  'procurement/rejectPurchaseRequest',
  async ({ id, reason }, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.rejectPurchaseRequest(id, { rejectionReason: reason.trim() });
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to reject purchase request');
    }
  }
);


export const rejectPurchaseOrder = createAsyncThunk(
  'procurement/rejectPurchaseOrder',
  async ({ id, reason }, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.rejectPurchaseOrder(id, reason);
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to reject purchase order');
    }
  }
);

export const fetchPurchaseOrderById = createAsyncThunk(
  'procurement/fetchPurchaseOrderById',
  async (id, { rejectWithValue }) => {
    try {
      const response = await procurementAPI.getPurchaseOrder(id);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch purchase order');
    }
  }
);

export const updatePurchaseOrder = createAsyncThunk(
  'procurement/updatePurchaseOrder',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      // Check if data is FormData (for files) or plain object
      const response = data instanceof FormData
        ? await procurementAPI.updatePurchaseOrderWithFiles(id, data)
        : await procurementAPI.updatePurchaseOrder(id, data);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update purchase order');
    }
  }
);

const initialState = {
  purchaseRequests: [],
  purchaseOrders: [],
  products: [],
  approvers: [],
  loading: false,
  success: false,
  error: null,
  pagination: {
    total: 0,
    page: 1,
    limit: 10,
  },
};

const procurementSlice = createSlice({
  name: 'procurement',
  initialState,
  reducers: {
    clearStatus: (state) => {
      state.success = false;
      state.error = null;
    },
    setSuccess: (state, action) => {
      state.success = action.payload || true;
      state.error = null;
    },
    setError: (state, action) => {
      state.error = action.payload;
      state.success = false;
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch Purchase Requests
      .addCase(fetchPurchaseRequests.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPurchaseRequests.fulfilled, (state, action) => {
        state.loading = false;
        // Handle both nested and flat payload structures
        const responseData = action.payload;
        const payloadData = responseData?.data || responseData || {};
        const requests = payloadData.purchaseRequests || [];
        state.purchaseRequests = Array.isArray(requests) ? requests : [];
        state.pagination = payloadData.pagination || state.pagination;
      })
      .addCase(fetchPurchaseRequests.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Fetch Purchase Requests For Workflow
      .addCase(fetchPurchaseRequestsForWorkflow.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPurchaseRequestsForWorkflow.fulfilled, (state, action) => {
        state.loading = false;
        // Handle both nested and flat payload structures
        const responseData = action.payload;
        const payloadData = responseData?.data || responseData || {};
        const requests = payloadData.purchaseRequests || [];
        state.purchaseRequests = Array.isArray(requests) ? requests : [];
        state.pagination = payloadData.pagination || state.pagination;
      })
      .addCase(fetchPurchaseRequestsForWorkflow.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Fetch Purchase Requests
      .addCase(fetchPurchaseRequestsAllQuotes.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPurchaseRequestsAllQuotes.fulfilled, (state, action) => {
        state.loading = false;
        // Handle both nested and flat payload structures
        const responseData = action.payload;
        const payloadData = responseData?.data || responseData || {};
        const requests = payloadData.purchaseRequests || [];
        state.purchaseRequests = Array.isArray(requests) ? requests : [];
        state.pagination = payloadData.pagination || state.pagination;
      })
      .addCase(fetchPurchaseRequestsAllQuotes.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })


      // Fetch Purchase Orders
      .addCase(fetchPurchaseOrders.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPurchaseOrders.fulfilled, (state, action) => {
        state.loading = false;
        const payloadData = action.payload?.data || {};
        const orders = payloadData.purchaseOrders || action.payload?.purchaseOrders || [];
        state.purchaseOrders = Array.isArray(orders) ? orders : [];
      })
      .addCase(fetchPurchaseOrders.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      .addCase(fetchProducts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        state.loading = false;
        state.products = action.payload || [];
      })
      .addCase(fetchProducts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Fetch Purchase Request Approvers
      .addCase(fetchPurchaseRequestApprovers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPurchaseRequestApprovers.fulfilled, (state, action) => {
        state.loading = false;
        const payloadData = action.payload?.data || {};
        const approvers = payloadData.approvers || [];
        state.approvers = Array.isArray(approvers) ? approvers : [];
      })
      .addCase(fetchPurchaseRequestApprovers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Create Purchase Request
      .addCase(createPurchaseRequest.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createPurchaseRequest.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        state.error = null;
        const created = action.payload?.purchaseRequest || action.payload;
        if (created && typeof created === 'object') {
          state.purchaseRequests.unshift(created);
        }
      })
      .addCase(createPurchaseRequest.rejected, (state, action) => {
        state.loading = false;
        state.success = false;
        state.error = action.payload;
      })
      // Submit Purchase Request
      .addCase(submitPurchaseRequest.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(submitPurchaseRequest.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        state.error = null;
        const submitted = action.payload;
        state.purchaseRequests = state.purchaseRequests.map((pr) =>
          pr.id === submitted.id ? submitted : pr
        );
      })
      .addCase(submitPurchaseRequest.rejected, (state, action) => {
        state.loading = false;
        state.success = false;
        state.error = action.payload;
      })
      // Approve Purchase Request
      .addCase(approvePurchaseRequest.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(approvePurchaseRequest.fulfilled, (state, action) => {
        state.loading = false;
        state.success = true;
        state.error = null;
        const approved = action.payload;
        state.purchaseRequests = state.purchaseRequests.map((pr) =>
          pr.id === approved.id ? approved : pr
        );
      })
      .addCase(approvePurchaseRequest.rejected, (state, action) => {
        state.loading = false;
        state.success = false;
        state.error = action.payload;
      })
      // Submit Purchase Request
      
      
      // Update Purchase Request
      .addCase(updatePurchaseRequest.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updatePurchaseRequest.fulfilled, (state, action) => {
        state.loading = false;
        const updated = action.payload?.purchaseRequest || action.payload;
        if (updated && typeof updated === 'object') {
          const index = state.purchaseRequests.findIndex(pr => pr.id === updated.id);
          if (index !== -1) {
            state.purchaseRequests[index] = updated;
          }
        }
      })
      .addCase(updatePurchaseRequest.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Approve Purchase Request
      

      .addCase(updatePurchaseOrderStatus.fulfilled, (state, action) => {
        state.purchaseOrders = state.purchaseOrders.filter(
          po => po.id !== action.payload.id
        );
      })

      .addCase(approvePurchaseOrder.fulfilled, (state, action) => {
        const po = state.purchaseOrders.find(
          (p) => p.id === action.payload.id
        );
        if (po) {
          po.status = 'APPROVED';
        }
      })

      // Reject Purchase Request
      .addCase(rejectPurchaseRequest.fulfilled, (state, action) => {
        const updated = action.payload?.purchaseRequest || action.payload;
        if (updated && typeof updated === 'object') {
          const index = state.purchaseRequests.findIndex(pr => pr.id === updated.id);
          if (index !== -1) {
            state.purchaseRequests[index] = updated;
          }
        }
      })

      // Approve Quote
      .addCase(approveQuote.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(approveQuote.fulfilled, (state, action) => {
        state.loading = false;
        state.success = 'Quote approved successfully!';
        // If the backend returns updated PR data, update it in state
        const updated = action.payload?.data?.purchaseRequest || action.payload?.purchaseRequest;
        if (updated && typeof updated === 'object') {
          const index = state.purchaseRequests.findIndex(pr => pr.id === updated.id);
          if (index !== -1) {
            state.purchaseRequests[index] = updated;
          }
        }
      })
      .addCase(approveQuote.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Delete Quote
      .addCase(deleteQuote.fulfilled, (state, action) => {
        // action.payload is the API response; update the matching PR if returned
        const updated = action.payload?.data?.purchaseRequest || action.payload?.purchaseRequest;
        if (updated && typeof updated === 'object') {
          const index = state.purchaseRequests.findIndex(pr => pr.id === updated.id);
          if (index !== -1) {
            state.purchaseRequests[index] = updated;
          }
        }
      })
      // Fetch Purchase Order By ID
      .addCase(fetchPurchaseOrderById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPurchaseOrderById.fulfilled, (state) => {
        state.loading = false;
        state.error = null;
      })
      .addCase(fetchPurchaseOrderById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Update Purchase Order
      .addCase(updatePurchaseOrder.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updatePurchaseOrder.fulfilled, (state, action) => {
        state.loading = false;
        state.error = null;
        const updated = action.payload?.data || action.payload;
        if (updated && updated.id) {
          const index = state.purchaseOrders.findIndex(po => po.id === updated.id);
          if (index !== -1) {
            state.purchaseOrders[index] = updated;
          }
        }
      })
      .addCase(updatePurchaseOrder.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { setLoading, setError, setSuccess, clearStatus, clearError } = procurementSlice.actions;
export default procurementSlice.reducer;