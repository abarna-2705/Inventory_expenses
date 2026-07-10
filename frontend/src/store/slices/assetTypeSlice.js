import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

// create assets type
// export const createAssetType = createAsyncThunk(
//     'assets/createAssetType',
//     async (assetTypeData, { rejectWithValue }) => {
//         try {
//             const response = await api.post('/assetsType', assetTypeData);
//             return response.data.data.assetstype;
//         } catch (error) {
//             return rejectWithValue(error.response?.data?.message || 'Failed to create assets type');
//         }
//     }
// )

export const createAssetType = createAsyncThunk(
    'assets/createAssetType',
    async (assetsData, { rejectWithValue }) => {
        try {
            const response = await api.post('/assetsType', assetsData);
            return response.data.data.asset; // ✅ return single asset
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create assets');
        }
    }
    // async (assetsData, { rejectWithValue }) => {
    //     try {
    //         const formData = new FormData();

    //         Object.entries(data).forEach(([key, value]) => {
    //             if (value !== null && value !== undefined) {
    //                 formData.append(key, value);
    //             }
    //         });

    //         const res = await api.post('/assetsType', formData, {
    //             headers: { 'Content-Type': 'multipart/form-data' }
    //         });

    //         return res.data.data.assetstype;
    //     } catch (error) {
    //         return rejectWithValue(
    //             error.response?.data?.message || 'Upload failed'
    //         );
    //     }
    // }
);

//fetch all assets 
export const fetchAssetsType = createAsyncThunk(
    'assets/fetchAssetsType',
    async (_, { rejectWithValue }) => {
        try {
            const res = await api.get('/assetsType');
            return res.data.data.assetstypes; // ✅ correct key
        } catch (err) {
            return rejectWithValue('Failed to fetch assets type');
        }
    }
);

export const updateAssetsType = createAsyncThunk(
    'assetsType/update',
    async ({ id, assetsData }, { rejectWithValue }) => {
        try {
            const res = await api.put(
                `/assetsType/${id}`,
                assetsData
            );

            return res.data.data.assetsType;
        } catch (err) {
            return rejectWithValue(err.response?.data?.message);
        }
    }
);

export const deleteAssetsType = createAsyncThunk(
    'assets/deleteAssetsType',
    async (id, { rejectWithValue }) => {
        try {
            await api.delete(`/assetsType/${id}`);
            return id;
        } catch (error) {
            return rejectWithValue("Delete failed");
        }
    }
);

const initialState = {
    assetsType: [],
    assetsList: [],
    loading: false,
    error: null,
};

const assetTypeSlice = createSlice({
    name: 'assetsType',
    initialState,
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
            // CREATE
            .addCase(createAssetType.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(createAssetType.fulfilled, (state, action) => {
                state.loading = false;
                state.assetsType.unshift(action.payload);
            })
            .addCase(createAssetType.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })

            // FETCH
            .addCase(fetchAssetsType.pending, (state) => {
                state.loading = true;
            })
            .addCase(fetchAssetsType.fulfilled, (state, action) => {
                state.loading = false;
                state.assetsType = action.payload;
            })
            .addCase(fetchAssetsType.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            // Update location
            .addCase(updateAssetsType.pending, (state) => {
                state.loading = true;
                state.error = null;
            })

            .addCase(updateAssetsType.fulfilled, (state, action) => {
                state.loading = false;

                if (!action.payload) return;

                const index = state.assetsType.findIndex(
                    item => item.id === action.payload.id
                );

                if (index !== -1) {
                    state.assetsType[index] = action.payload; // ✅ correct
                }
            })

            .addCase(updateAssetsType.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })
            // delete assets
            .addCase(deleteAssetsType.fulfilled, (state, action) => {
                state.assetsType = state.assetsType.filter(
                    asset => asset.id !== action.payload
                );
            });


    }

});

export const { setFilters } = assetTypeSlice.actions;
export default assetTypeSlice.reducer;