import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { notificationAPI } from '../../services/api';
import { logout } from './authSlice';

const initialState = {
  items: [],
  pagination: {
    currentPage: 1,
    totalPages: 0,
    totalNotifications: 0,
    hasNext: false,
    hasPrev: false,
  },
  status: 'idle',
  error: null,
  unreadCount: 0,
  lastFetched: null,
};

export const fetchNotifications = createAsyncThunk(
  'notifications/fetch',
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await notificationAPI.getNotifications(params);
      return response.data?.data || {};
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to load notifications'
      );
    }
  }
);

export const markNotificationRead = createAsyncThunk(
  'notifications/markRead',
  async (notificationId, { rejectWithValue }) => {
    try {
      const response = await notificationAPI.markAsRead(notificationId);
      return response.data?.data?.notification;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || 'Failed to update notification'
      );
    }
  }
);

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    resetNotifications: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.status = 'succeeded';
        const { notifications = [], pagination = {} } = action.payload;
        state.items = notifications;
        state.pagination = {
          currentPage: pagination.currentPage || 1,
          totalPages: pagination.totalPages || 0,
          totalNotifications: pagination.totalNotifications || notifications.length,
          hasNext: Boolean(pagination.hasNext),
          hasPrev: Boolean(pagination.hasPrev),
        };
        state.unreadCount = notifications.filter((notification) => !notification.isRead).length;
        state.lastFetched = Date.now();
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || action.error?.message;
      })
      .addCase(markNotificationRead.fulfilled, (state, action) => {
        state.error = null;
        const updatedNotification = action.payload;
        if (!updatedNotification) {
          return;
        }
        const index = state.items.findIndex((item) => item.id === updatedNotification.id);
        if (index !== -1) {
          state.items[index] = { ...state.items[index], ...updatedNotification };
        }
        state.unreadCount = state.items.filter((notification) => !notification.isRead).length;
      })
      .addCase(markNotificationRead.rejected, (state, action) => {
        state.error = action.payload || action.error?.message;
      })
      .addCase(logout.fulfilled, () => initialState)
      .addCase('supplierAuth/logout/fulfilled', () => initialState);
  },
});

export const { resetNotifications } = notificationsSlice.actions;
export default notificationsSlice.reducer;
