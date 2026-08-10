import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { authAPI } from '../../services/api';

// Async thunks
export const login = createAsyncThunk(
  'auth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      const response = await authAPI.login(credentials);
      const { token, user } = response.data.data;
      localStorage.removeItem('supplierToken');
      localStorage.removeItem('token');
      localStorage.setItem('userToken', token);
      return { token, user };
    } catch (error) {
      // Provide specific error messages based on response status
      if (error.response?.status === 401) {
        return rejectWithValue('Invalid username or password');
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

export const verifyToken = createAsyncThunk(
  'auth/verifyToken',
  async (_, { rejectWithValue }) => {
    try {
      const response = await authAPI.verifyToken();
      return response.data.data.user;
    } catch (error) {
      localStorage.removeItem('userToken');
      // Don't show error if verification fails - just logout silently
      return rejectWithValue(null);
    }
  }
);

export const register = createAsyncThunk(
  'auth/register',
  async (userData, { rejectWithValue }) => {
    try {
      const response = await authAPI.register(userData);
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Registration failed');
    }
  }
);

export const updateProfile = createAsyncThunk(
  'auth/updateProfile',
  async (profileData, { rejectWithValue }) => {
    try {
      const response = await authAPI.updateProfile(profileData);
      return response.data.data.user;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || 'Profile update failed');
    }
  }
);


export const logout = createAsyncThunk('auth/logout', async () => {
  localStorage.removeItem('userToken');
  localStorage.removeItem('supplierToken');
  localStorage.removeItem('token');
  localStorage.removeItem('fcmToken');
  return null;
});

const initialState = {
  user: null,
  token: localStorage.getItem('userToken'),
  isAuthenticated: false,
  loading: !!localStorage.getItem('userToken'),
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    syncCurrentUser: (state, action) => {
      if (state.user && state.user.id === action.payload.id) {
        state.user = { ...state.user, ...action.payload };
      }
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
        state.isAuthenticated = true;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.error = null;
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        state.isAuthenticated = false;
        state.user = null;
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
        state.error = null;
        // Don't set as authenticated since user needs approval
      })
      .addCase(register.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // Verify Token
      .addCase(verifyToken.pending, (state) => {
        state.loading = true;
      })
      .addCase(verifyToken.fulfilled, (state, action) => {
        state.loading = false;
        state.isAuthenticated = true;
        state.user = action.payload;
        state.error = null;
      })
      .addCase(verifyToken.rejected, (state, action) => {
        state.loading = false;
        state.isAuthenticated = false;
        state.user = null;
        state.token = null;
        state.error = action.payload;
      })
      // Update Profile
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.user = action.payload;
        state.error = null;
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.error = action.payload || 'Profile update failed';
      })
      // Logout
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
        state.error = null;
      });
  },
});

export const { clearError, setLoading, syncCurrentUser } = authSlice.actions;
export default authSlice.reducer;