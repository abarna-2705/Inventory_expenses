import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { procurementAPI } from '../../services/api';

export const submitInvoice = createAsyncThunk(
    'procurement/submitInvoice',
    async ({ id, approverIds } = {}, { rejectWithValue }) => {
        try {
            const payload = Array.isArray(approverIds) ? { approverIds } : {};
            const response = await procurementAPI.submitInvoice(id, payload);
            return response.data.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Failed to submit Invoice');
        }
    }
);

export const fetchPoItems = createAsyncThunk(
    'procurement/fetchPoItems',
    async (_, { rejectWithValue }) => {
        try {
            const response = await procurementAPI.getAllPoItemsInv();
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch PO items');
        }
    }
);

export const approveInvoice = createAsyncThunk(
    'procurement/approveInvoice',
    async (id, { rejectWithValue }) => {
        try {
            const response = await procurementAPI.approveInvoice(id);
            return response.data.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Failed to approve Invoice');
        }
    }
);

export const rejectInvoice = createAsyncThunk(
    'procurement/rejectInvoice',
    async ({ id, reason }, { rejectWithValue }) => {
        try {
            const response = await procurementAPI.rejectInvoice(id, reason);
            return response.data.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Failed to reject Invoice');
        }
    }
);

const initialState = {
    invoices: [],
    error: null,
    loading: false,
    pagination: {
        total: 0,
        page: 1,
        limit: 10,
    },
    poItems: [],
};

const invoiceSlice = createSlice({
    name: 'invoices',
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
            // Submit Purchase Request
            .addCase(submitInvoice.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(submitInvoice.fulfilled, (state, action) => {
                state.loading = false;
                const updated = action.payload?.invoices || action.payload;
                if (updated && typeof updated === 'object') {
                    const index = state.invoices.findIndex((pr) => pr.id === updated.id);
                    if (index !== -1) {
                        state.invoices[index] = updated;
                    } else {
                        state.invoices.unshift(updated);
                    }
                }
            })
            .addCase(submitInvoice.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })

            .addCase(approveInvoice.fulfilled, (state, action) => {
                const po = state.invoices.find(
                    (p) => p.id === action.payload.id
                );
                if (po) {
                    po.status = 'APPROVED';
                }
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

            // Reject Purchase Request
            .addCase(rejectInvoice.fulfilled, (state, action) => {
                const updated = action.payload?.invoices || action.payload;
                if (updated && typeof updated === 'object') {
                    const index = state.invoices.findIndex(pr => pr.id === updated.id);
                    if (index !== -1) {
                        state.invoices[index] = updated;
                    }
                }
            });
    },

});

export const { setLoading, setError, clearError } = invoiceSlice.actions;
export default invoiceSlice.reducer;