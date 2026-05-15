
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchlocationStates = createAsyncThunk(
  'locations/fetchlocationStates',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/locations/locStates');
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch location states');
    }
  }
);

export const fetchAssetsType = createAsyncThunk(
  'assetsType/fetchAssetsType',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/assetsType/assetsTypeDetails');
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch Assets Types');
    }
  }
);

export const fetchAssetsUsers = createAsyncThunk(
  'assetsUsers/fetchAssetsUsers',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/hoAssets/assetsUsers');
      return response.data.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch Assets Users');
    }
  }
);

export const createAssets = createAsyncThunk(
  'assets/createAssets',
  // async (assetsData, { rejectWithValue }) => {
  //   try {
  //     const response = await api.post('/assets', assetsData);
  //     return response.data.data.asset; // ✅ return single asset
  //   } catch (error) {
  //     return rejectWithValue(error.response?.data?.message || 'Failed to create assets');
  //   }
  // }
  async (assetsData, { rejectWithValue }) => {
    try {
      const formData = new FormData();

      Object.entries(assetsData).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          formData.append(key, value);
        }
      });

      const res = await api.post('/assets', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      return res.data.data.assetstype;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || 'Upload failed'
      );
    }
  }
);

export const createBulkAssets = createAsyncThunk(
  'assets/createBulkAssets',
  async (formData, { rejectWithValue }) => {
    try {
      const response = await api.post('/assets/bulk', formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        }
      );
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || 'Bulk creation failed'
      );
    }
  }
);

export const createBulkEmployeeAssets = createAsyncThunk(
  'assets/createBulkEmployeeAssets',
  async (formData, { rejectWithValue }) => {
    try {
      const response = await api.post('/hoAssets/bulk', formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        }
      );
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || 'Bulk creation failed'
      );
    }
  }
);

export const createHOAssets = createAsyncThunk(
  'assets/createHOAssets',
  async (HOassetsData, { rejectWithValue }) => {
    try {
      const formData = new FormData();

      Object.entries(HOassetsData).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          formData.append(key, value);
        }
      });

      const res = await api.post('/hoAssets', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      return res.data.data.asset;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || 'Upload failed'
      );
    }
  }
);

export const updateAssets = createAsyncThunk(
  'assets/updateAssets',
  async ({ id, assetsData }, { rejectWithValue }) => {
    try {
      let data;
      if (assetsData instanceof FormData) {
        data = assetsData;
      } else {
        data = new FormData();
        Object.entries(assetsData).forEach(([key, value]) => {
          if (value !== null && value !== undefined) {
            data.append(key, value);
          }
        });
      }

      const response = await api.put(`/assets/${id}`, data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      return response.data.data.asset; 
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update assets');
    }
  }
);

export const updateHOAssets = createAsyncThunk(
  'assets/updateHOAssets',
  async ({ id, assetsData }, { rejectWithValue }) => {
    try {
      let data;
      if (assetsData instanceof FormData) {
        data = assetsData;
      } else {
        data = new FormData();
        Object.entries(assetsData).forEach(([key, value]) => {
          if (value !== null && value !== undefined) {
            data.append(key, value);
          }
        });
      }

      const response = await api.put(`/hoAssets/${id}`, data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      return response.data.data.asset;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Failed to update assets');
    }
  }
);

//fetch all assets 
export const fetchAssets = createAsyncThunk(
  'assets/fetchAssets',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get('/assets');
      return res.data.data;
    } catch (err) {
      return rejectWithValue('Failed to fetch assets');
    }
  }
);

export const deleteAssets = createAsyncThunk(
  'assets/deleteAssets',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/assets/${id}`);
      return id;
    } catch (error) {
      return rejectWithValue("Delete failed");
    }
  }
);

export const deleteHOAssets = createAsyncThunk(
  'assets/deleteHOAssets',
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/hoAssets/${id}`);
      return id;
    } catch (error) {
      return rejectWithValue("Delete failed");
    }
  }
);

const initialState = {
  assets: [],
  HOassets: [],
  assetsUsers: [], // Added missing state
  assetsList: [],
  assets_code: [],
  model: [],
  states: [],
  divisions: [],
  stationNames: [],
  stationCodes: [],
  pagination: {
    currentPage: 1,
    totalPages: 1,
    totalAssets: 0,
    hasNext: false,
    hasPrev: false
  },
  filters: {
    search: '',
    state: '',
    division: '',
    category: '',
    station_name: ''
  },
  error: null
};


const assetSlice = createSlice({
  name: 'assets',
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
      .addCase(fetchlocationStates.fulfilled, (state, action) => {
        state.states = action.payload.states;
        state.divisions = action.payload.divisions;
        state.stationNames = action.payload.stationNames;
        state.stationCodes = action.payload.stationCodes;
      })
      //fetch assets type
      .addCase(fetchAssetsType.fulfilled, (state, action) => {
        state.assetsList = action.payload;
      })

      //fetch assets users
      .addCase(fetchAssetsUsers.fulfilled, (state, action) => {
        state.assetsUsers = action.payload;
      })

      // Create location
      .addCase(createAssets.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createAssets.fulfilled, (state, action) => {
        state.loading = false;
        state.assets.unshift(action.payload);
      })
      .addCase(createAssets.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Bulk Create
      .addCase(createBulkAssets.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createBulkAssets.fulfilled, (state, action) => {
        state.loading = false;
        // We might want to refresh the list instead of unshifting multiple items to avoid complexity
        // or we could assume fetchAssets will be called after
      })
      .addCase(createBulkAssets.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      .addCase(createBulkEmployeeAssets.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createBulkEmployeeAssets.fulfilled, (state, action) => {
        state.loading = false;
        // We might want to refresh the list instead of unshifting multiple items to avoid complexity
        // or we could assume fetchAssets will be called after
      })
      .addCase(createBulkEmployeeAssets.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // create HO Assets 
      .addCase(createHOAssets.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createHOAssets.fulfilled, (state, action) => {
        state.loading = false;
        state.HOassets.unshift(action.payload);
      })
      .addCase(createHOAssets.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Update location

      // Update location
      .addCase(updateAssets.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateAssets.fulfilled, (state, action) => {
        state.loading = false;

        if (!action.payload) return;

        const index = state.assets.findIndex(
          asset => asset.id === action.payload.id
        );

        if (index !== -1) {
          state.assets[index] = action.payload; // ✅ correct
        }
      })

      .addCase(updateAssets.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      //fetch all assets
      .addCase(fetchAssets.fulfilled, (state, action) => {
        state.assets = action.payload.assets;
        state.pagination = action.payload.pagination;
      })
      // delete assets
      .addCase(deleteAssets.fulfilled, (state, action) => {
        state.assets = state.assets.filter(
          asset => asset.id !== action.payload
        );
      })

      .addCase(deleteHOAssets.fulfilled, (state, action) => {
        state.HOassets = state.HOassets.filter(
          asset => asset.id !== action.payload
        );
      });

  }
});


export const { setFilters } = assetSlice.actions;
export default assetSlice.reducer;
