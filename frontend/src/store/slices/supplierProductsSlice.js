import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { supplierProductAPI } from '../../services/api';

export const fetchPoItems = createAsyncThunk(
    'supplierProduct/fetchPoItems',
    async (_, { rejectWithValue }) => {
        try {
            const response = await supplierProductAPI.getAllPoItems();
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch PO items');
        }
    }
);
const initialState = {
    supplierProduct: [],
    loading: false,
    error: null,
    pagination: {
        currentPage: 1,
        totalProducts: 0,
        totalPages: 0,
        hasNext: false,
        hasPrev: false,
    },
    poItems: [],
};

const supplierProductsSlice = createSlice({
    name: 'supplierProduct',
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
            });
    },
});


export const { setLoading, setError, clearError, resetSuppliers } = supplierProductsSlice.actions;
export default supplierProductsSlice.reducer;