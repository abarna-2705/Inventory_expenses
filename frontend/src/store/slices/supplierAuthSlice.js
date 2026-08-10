import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { authAPI } from '../../services/api';

// Async thunks
export const login = createAsyncThunk(
  'supplierAuth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      const response = await authAPI.supplierLogin(credentials);
      const { token, supplier } = response.data.data;
      const message = response.data.message || 'Login successful';
      localStorage.removeItem('userToken');
      localStorage.removeItem('token');
      localStorage.setItem('supplierToken', token);
      return { token, supplier, message };
    } catch (error) {
      // Provide specific error messages based on response status
      if (error.response?.status === 401) {
        return rejectWithValue('Invalid email or password');
      } else if (error.response?.status === 403) {
        const status = error.response.data?.status;
        if (status === 'pending_approval') {
          return rejectWithValue('Your account is pending admin approval. Please wait for approval.');
        } else if (status === 'rejected') {
          return rejectWithValue(error.response.data?.message || 'Your account has been rejected by administrator.');
        } else if (status === 'inactive') {
          return rejectWithValue('Your account has been deactivated. Please contact administrator.');
        }
      } else if (error.message === 'Network Error' || !error.response) {
        return rejectWithValue('Unable to connect to server. Please check your internet connection.');
      }
      return rejectWithValue(error.response?.data?.message || 'Login failed. Please try again.');
    }
  }
);

export const verifyTokenSupplier = createAsyncThunk(
  'supplierAuth/verifyTokenSupplier',
  async (_, { rejectWithValue }) => {
    try {
      const response = await authAPI.supplierVerifyToken();
      console.log("VERIFY RESPONSE:", response.data);
      return response.data.data.supplier;
    } catch (error) {
      localStorage.removeItem('supplierToken');
      // Don't show error if verification fails - just logout silently
      return rejectWithValue(null);
    }
  }
);

export const register = createAsyncThunk(
  'supplierAuth/register',
  async (userData, { rejectWithValue }) => {
    try {
      const response = await authAPI.supplierRegister(userData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Registration failed');
    }
  }
);

export const updateProfile = createAsyncThunk(
  'supplierAuth/updateProfile',
  async (profileData, { rejectWithValue }) => {
    try {
      const response = await authAPI.supplierUpdateProfile(profileData);
      return response.data.data.supplier;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Profile update failed');
    }
  }
);


export const logout = createAsyncThunk('supplierAuth/logout', async () => {
  localStorage.removeItem('supplierToken');
  localStorage.removeItem('userToken');
  localStorage.removeItem('token');
  localStorage.removeItem('fcmToken');
  return null;
});

const initialState = {
  supplier: null,
  token: localStorage.getItem('supplierToken'),
  isSupplierAuthenticated: false,
  loading: !!localStorage.getItem('supplierToken'),
  error: null,
  success: null,
};

const supplierAuthSlice = createSlice({
  name: 'supplierAuth',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
      state.success = null;
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // Login
      .addCase(login.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.loading = false;
        state.isSupplierAuthenticated = true;
        state.supplier = action.payload.supplier;
        state.token = action.payload.token;
        state.success = action.payload.message;
        state.error = null;
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        state.isSupplierAuthenticated = false;
        state.supplier = null;
        state.token = null;
        state.error = action.payload;
      })
      // Register
      .addCase(register.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(register.fulfilled, (state, action) => {
        state.loading = false;
        state.success = action.payload.message || 'Registration successful. Please wait for admin approval.';
        state.error = null;
        // Don't set as authenticated since user needs approval
      })
      .addCase(register.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Verify Token
      .addCase(verifyTokenSupplier.pending, (state) => {
        state.loading = true;
      })
      .addCase(verifyTokenSupplier.fulfilled, (state, action) => {
        state.loading = false;
        state.isSupplierAuthenticated = true;
        state.supplier = action.payload;
        state.error = null;
      })
      .addCase(verifyTokenSupplier.rejected, (state, action) => {
        state.loading = false;
        state.isSupplierAuthenticated = false;
        state.supplier = null;
        state.token = null;
        state.error = action.payload;
      })
      // Update Profile
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.supplier = action.payload;
        state.error = null;
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.error = action.payload || 'Profile update failed';
      })
      // Logout
      .addCase(logout.fulfilled, (state) => {
        state.supplier = null;
        state.token = null;
        state.isSupplierAuthenticated = false;
        state.error = null;
      });
  },
});

export const { clearError, setLoading } = supplierAuthSlice.actions;
export default supplierAuthSlice.reducer;