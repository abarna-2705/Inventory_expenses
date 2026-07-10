import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { userAPI } from '../../services/api';

const initialState = {
  users: [],
  pagination: {
    currentPage: 1,
    totalPages: 1,
    totalUsers: 0,
    hasNext: false,
    hasPrev: false,
  },
  filters: {
    search: '',
    role: '',
    status: 'all',
    department: '',
  },
  loading: false,
  saving: false,
  error: null,
  resettingUserId: null,
};

const extractErrorMessage = (error, fallbackMessage) => {
  const response = error.response?.data;

  if (response?.errors) {
    const { errors } = response;

    if (Array.isArray(errors) && errors.length > 0) {
      const firstError = errors[0];
      if (typeof firstError === 'string') {
        return firstError;
      }
      if (firstError?.message) {
        return firstError.message;
      }
    } else if (typeof errors === 'object') {
      const firstKey = Object.keys(errors)[0];
      if (firstKey) {
        const firstValue = errors[firstKey];
        if (Array.isArray(firstValue) && firstValue.length > 0) {
          return firstValue[0];
        }
        if (typeof firstValue === 'string') {
          return firstValue;
        }
      }
    }
  }

  return response?.message || fallbackMessage;
};

export const fetchUsers = createAsyncThunk(
  'users/fetch',
  async (params, { rejectWithValue }) => {
    try {
      const response = await userAPI.getUsers(params);
      return response.data?.data;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'Failed to fetch users'));
    }
  }
);

export const createUser = createAsyncThunk(
  'users/create',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await userAPI.createUser(payload);
      return response.data?.data?.user;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'Failed to create user'));
    }
  }
);

export const updateUser = createAsyncThunk(
  'users/update',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const response = await userAPI.updateUser(id, data);
      return response.data?.data?.user;
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'Failed to update user'));
    }
  }
);

export const deactivateUser = createAsyncThunk(
  'users/deactivate',
  async (id, { rejectWithValue }) => {
    try {
      await userAPI.deleteUser(id);
      return { id };
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'Failed to deactivate user'));
    }
  }
);

export const permanentDeleteUser = createAsyncThunk(
  'users/permanentDelete',
  async (id, { rejectWithValue }) => {
    try {
      await userAPI.permanentDeleteUser(id);
      return { id };
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'Failed to permanently delete user'));
    }
  }
);

export const resetUserPassword = createAsyncThunk(
  'users/resetPassword',
  async ({ id, newPassword }, { rejectWithValue }) => {
    try {
      await userAPI.resetPassword(id, { newPassword });
      return { id };
    } catch (error) {
      return rejectWithValue(extractErrorMessage(error, 'Failed to reset password'));
    }
  }
);

const userSlice = createSlice({
  name: 'users',
  initialState,
  reducers: {
    setFilters: (state, action) => {
      state.filters = {
        ...state.filters,
        ...action.payload,
      };
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUsers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.loading = false;
        state.users = action.payload?.users || [];
        state.pagination = action.payload?.pagination
          ? {
            ...state.pagination,
            ...action.payload.pagination,
          }
          : { ...state.pagination, totalUsers: state.users.length };
      })
      .addCase(fetchUsers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Unable to fetch users';
      })
      .addCase(createUser.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(createUser.fulfilled, (state, action) => {
        state.saving = false;
        if (action.payload) {
          state.users = [action.payload, ...state.users];
          state.pagination.totalUsers += 1;
        }
      })
      .addCase(createUser.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload || 'Unable to create user';
      })
      .addCase(updateUser.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(updateUser.fulfilled, (state, action) => {
        state.saving = false;
        if (action.payload) {
          state.users = state.users.map((user) =>
            user.id === action.payload.id ? { ...user, ...action.payload } : user
          );
        }
      })
      .addCase(updateUser.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload || 'Unable to update user';
      })
      .addCase(deactivateUser.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(deactivateUser.fulfilled, (state, action) => {
        state.saving = false;
        const { id } = action.payload || {};
        if (id) {
          state.users = state.users.map((user) =>
            user.id === id ? { ...user, isActive: false } : user
          );
        }
      })
      .addCase(deactivateUser.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload || 'Unable to deactivate user';
      })
      .addCase(permanentDeleteUser.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(permanentDeleteUser.fulfilled, (state, action) => {
        state.saving = false;
        const { id } = action.payload || {};
        if (id) {
          state.users = state.users.filter((user) => user.id !== id);
        }
      })
      .addCase(permanentDeleteUser.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload || 'Unable to permanently delete user';
      })
      .addCase(resetUserPassword.pending, (state, action) => {
        state.resettingUserId = action.meta.arg.id;
        state.error = null;
      })
      .addCase(resetUserPassword.fulfilled, (state) => {
        state.resettingUserId = null;
      })
      .addCase(resetUserPassword.rejected, (state, action) => {
        state.resettingUserId = null;
        state.error = action.payload || 'Unable to reset password';
      });
  },
});

export const { setFilters, clearError } = userSlice.actions;
export default userSlice.reducer;