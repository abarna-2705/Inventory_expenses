import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const savePODesign = createAsyncThunk(
  'poDesign/savePODesign',
  async (designData, { rejectWithValue }) => {
    try {
      const response = await api.post('/po-design', designData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const fetchPODesign = createAsyncThunk(
  'poDesign/fetchPODesign',
  async (poId, { rejectWithValue }) => {
    try {
      const response = await api.get(`/po-design/${poId || 'global'}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);


const poDesignSlice = createSlice({
  name: 'poDesign',
  initialState: {
    design: null,
    loading: false,
    error: null,
    saveSuccess: false,
  },
  reducers: {
    clearDesignError: (state) => {
      state.error = null;
    },
    resetSaveSuccess: (state) => {
      state.saveSuccess = false;
    },
    clearDesign: (state) => {
      state.design = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(savePODesign.pending, (state) => {
        state.loading = true;
        state.saveSuccess = false;
      })
      .addCase(savePODesign.fulfilled, (state, action) => {
        state.loading = false;
        state.design = action.payload.data;
        state.saveSuccess = true;
      })
      .addCase(savePODesign.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchPODesign.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchPODesign.fulfilled, (state, action) => {
        state.loading = false;
        state.design = action.payload.data;
      })
      .addCase(fetchPODesign.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearDesignError, resetSaveSuccess, clearDesign } = poDesignSlice.actions;
export default poDesignSlice.reducer;
