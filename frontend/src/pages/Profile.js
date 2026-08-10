import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { updateProfile } from '../store/slices/authSlice';
import api from '../services/api';

const API_ORIGIN = (api.defaults.baseURL || '').replace(/\/api\/?$/, '');

const Profile = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    username: '',
    email: '',
    location: '',
    phone: '',
  });

  const [profileImageState, setProfileImageState] = useState({ value: null, dirty: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const fileInputRef = useRef(null);
  const MAX_IMAGE_SIZE = 256 * 1024;

  useEffect(() => {
    if (user) {
      setFormData({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        username: user.username || '',
        email: user.email || '',
        location: user.location || '',
        phone: user.phone || '',
      });
      setProfileImageState({ value: user.profileImage || null, dirty: false });
    }
  }, [user]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setSuccess(null);
    setError(null);
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const resetFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const convertFileToBase64 = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Unable to read file'));
        }
      };
      reader.onerror = () => reject(new Error('Unable to read file'));
      reader.readAsDataURL(file);
    });

  const handleImageSelect = async (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setSuccess(null);
    setError(null);

    const allowedTypes = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

    if (!allowedTypes.includes(file.type)) {
      setError('Unsupported image format. Use PNG, JPEG, GIF, or WEBP.');
      resetFileInput();
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setError('Profile image must be 256 KB or smaller.');
      resetFileInput();
      return;
    }

    setProfileImageState({ value: file, dirty: true });
    resetFileInput();
  };

  const handleRemoveImage = () => {
    setSuccess(null);
    setError(null);
    setProfileImageState({ value: null, dirty: true });
    resetFileInput();
  };

  const handleChooseImage = () => {
    setSuccess(null);
    setError(null);
    fileInputRef.current?.click();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    const payload = new FormData();
    payload.append('firstName', formData.firstName.trim());
    payload.append('lastName', formData.lastName.trim());

    if (formData.username.trim()) {
      payload.append('username', formData.username.trim());
    } else if (user?.username) {
      payload.append('username', '');
    }

    if (formData.email.trim()) {
      payload.append('email', formData.email.trim());
    } else if (user?.email) {
      payload.append('email', '');
    }

    if (formData.location.trim()) {
      payload.append('location', formData.location.trim());
    } else if (user?.location) {
      payload.append('location', '');
    }

    if (formData.phone.trim()) {
      payload.append('phone', formData.phone.trim());
    } else if (user?.phone) {
      payload.append('phone', '');
    }

    if (profileImageState.dirty) {
      if (profileImageState.value instanceof File) {
        payload.append('profileImage', profileImageState.value);
      } else if (profileImageState.value === null) {
        payload.append('removeProfileImage', 'true');
      }
    }

    try {
      await dispatch(updateProfile(payload)).unwrap();
      setSuccess('Profile updated successfully.');
    } catch (submissionError) {
      setError(
        typeof submissionError === 'string'
          ? submissionError
          : 'Failed to update profile. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const initials = useMemo(() => {
    const first = formData.firstName?.charAt(0) || user?.firstName?.charAt(0) || '';
    const last = formData.lastName?.charAt(0) || user?.lastName?.charAt(0) || '';
    return `${first}${last}`.toUpperCase();
  }, [formData.firstName, formData.lastName, user]);

  if (!user) {
    return (
      <Box sx={{ p: 4 }}>
        <Alert severity="info">Unable to load profile. Try signing in again.</Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4" sx={{ mb: 3, fontWeight: 700 }}>
        My Profile
      </Typography>

      <Grid container spacing={3}>
        <Grid item xs={12} md={4}>
          <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
            <CardContent>
              <Stack spacing={2} alignItems="center">
                <Avatar
                  sx={{ width: 88, height: 88, fontSize: 36 }}
                  src={
                    profileImageState.value instanceof File
                      ? URL.createObjectURL(profileImageState.value)
                      : profileImageState.value
                        ? `${API_ORIGIN}/${profileImageState.value}`
                        : undefined
                  }
                >
                  {initials || 'U'}
                </Avatar>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/gif,image/webp"
                  style={{ display: 'none' }}
                  onChange={handleImageSelect}
                />
                <Stack direction="row" spacing={1}>
                  <Button size="small" variant="outlined" onClick={handleChooseImage}>
                    Upload Photo
                  </Button>
                  <Button
                    size="small"
                    color="inherit"
                    disabled={!profileImageState.value}
                    onClick={handleRemoveImage}
                  >
                    Remove
                  </Button>
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  PNG, JPEG, GIF, or WEBP up to 256 KB.
                </Typography>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="h6">
                    {user.firstName} {user.lastName}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {user.role?.toUpperCase()}
                  </Typography>
                </Box>
                <Divider flexItem />
                <Stack spacing={1} sx={{ width: '100%' }}>
                  <Typography variant="body2" color="text.secondary">
                    Email
                  </Typography>
                  <Typography variant="body1">{user.email}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    Username
                  </Typography>
                  <Typography variant="body1">{user.username}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    Department
                  </Typography>
                  <Typography variant="body1">{user.department || 'Not specified'}</Typography>
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={8}>
          <Card elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
            <CardHeader
              title="Update Profile"
              subheader="Keep your contact details up to date for collaboration."
            />
            <CardContent>
              <Box component="form" onSubmit={handleSubmit} noValidate sx={{ mt: 1 }}>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <TextField
                      required
                      fullWidth
                      name="firstName"
                      label="First Name"
                      value={formData.firstName}
                      onChange={handleChange}
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField
                      required
                      fullWidth
                      name="lastName"
                      label="Last Name"
                      value={formData.lastName}
                      onChange={handleChange}
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      name="username"
                      label="Username"
                      value={formData.username}
                      onChange={handleChange}
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      name="email"
                      label="Email"
                      type="email"
                      value={formData.email}
                      onChange={handleChange}
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      name="location"
                      label="Location"
                      value={formData.location}
                      onChange={handleChange}
                    />
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      name="phone"
                      label="Phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="Include country code if applicable"
                    />
                  </Grid>
                </Grid>

                {error ? (
                  <Alert severity="error" sx={{ mt: 3 }}>
                    {error}
                  </Alert>
                ) : null}
                {success ? (
                  <Alert severity="success" sx={{ mt: 3 }}>
                    {success}
                  </Alert>
                ) : null}

                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 3 }}>
                  <Button type="submit" variant="contained" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Changes'}
                  </Button>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default React.memo(Profile);
