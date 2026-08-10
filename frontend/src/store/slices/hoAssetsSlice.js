
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

// Make sure the thunk is correct:
export const fetchHoAssets = createAsyncThunk(
    'hoAssets/fetchHoAssets',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get('/hoAssets', {
                params: { limit: 1000 } // pull everything; component does its own pagination/filtering
            });
            return response.data;
        } catch (error) {
            console.error('Thunk error:', error);
            return rejectWithValue(error.response?.data || 'Error fetching assets');
        }
    }
);

const hoAssetsSlice = createSlice({
    name: 'hoAssets',
    initialState: {
        Hoassets: [],
        loading: false,
        error: null,
        filters: {
            search: '',
            department: '',
            assets_type: '',
            users: '',
            category: '',
            location: ''
        }
    },
    reducers: {
        setFilters: (state, action) => {
            state.filters = {
                ...state.filters,
                ...action.payload
            };
        },
        clearError: (state) => {
            state.error = null;
        }
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchHoAssets.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchHoAssets.fulfilled, (state, action) => {
                state.loading = false;
                state.Hoassets = action.payload.data.HOassets;
            })
            .addCase(fetchHoAssets.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            });
    },
});

export const { setFilters, clearError } = hoAssetsSlice.actions;
export default hoAssetsSlice.reducer;