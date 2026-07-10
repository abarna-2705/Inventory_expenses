import {
  Grid,
  TextField,
  Button,
  MenuItem,
  FormControl,
  Select,
  InputLabel,
  Autocomplete,
  Typography,
  Alert,Snackbar
} from '@mui/material';
import { useEffect, useState } from 'react';
import axios from 'axios';

const ROLE_OPTIONS = [
  { value: 'CEO', label: 'CEO' },
  { value: 'ADMIN', label: 'Administrator' },
  { value: 'MANAGER', label: 'Manager' },
  { value: 'STAFF', label: 'Staff' }
];

const MANAGER_TYPE_OPTIONS = [
  { value: 'REPORTING_MANAGER', label: 'Reporting Manager' },
  { value: 'MANAGER', label: 'Manager' }
];

export default function CreateUser() {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    username: '',
    password: '',
    role: '',
    department: '',
    phone: '',
    managerType: '',
    managerId: ''
  });

  const [departments, setDepartments] = useState([]);
  const [managerOptions, setManagerOptions] = useState([]);
  const [error, setError] = useState('');

  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  // Fetch managers when staff selects managerType
  useEffect(() => {
    if (formData.role === 'STAFF' && formData.managerType) {
      axios
        .get(`/api/users/managers?type=${formData.managerType}`)
        .then((res) => setManagerOptions(res.data))
        .catch(() => setManagerOptions([]));
    }
  }, [formData.managerType, formData.role]);

  const handleSubmit = async () => {
    try {
      setError('');
      await axios.post('/api/users', formData);
      setSnackbar({ open: true, message: 'User Created Successfully', severity: 'success' });
    } catch (err) {
      setError(err.response?.data?.message || 'Error creating user');
    }
  };

  const isManager = formData.role === 'MANAGER';
  const isStaff = formData.role === 'STAFF';

  return (
    <div>
      <Typography variant="h5" fontWeight={700} mb={2}>
        Create User
      </Typography>

      <Grid container spacing={2}>
        {error && (
          <Grid item xs={12}>
            <Alert severity="error">{error}</Alert>
          </Grid>
        )}

        {/* Common Fields */}
        <Grid item xs={6}>
          <TextField
            label="First Name"
            fullWidth
            size="small"
            required
            value={formData.firstName}
            onChange={(e) =>
              setFormData({ ...formData, firstName: e.target.value })
            }
          />
        </Grid>

        <Grid item xs={6}>
          <TextField
            label="Last Name"
            fullWidth
            size="small"
            required
            value={formData.lastName}
            onChange={(e) =>
              setFormData({ ...formData, lastName: e.target.value })
            }
          />
        </Grid>

        <Grid item xs={6}>
          <TextField
            label="Email"
            fullWidth
            size="small"
            required
            value={formData.email}
            onChange={(e) =>
              setFormData({ ...formData, email: e.target.value })
            }
          />
        </Grid>

        <Grid item xs={6}>
          <TextField
            label="Username"
            fullWidth
            size="small"
            required
            value={formData.username}
            onChange={(e) =>
              setFormData({ ...formData, username: e.target.value })
            }
          />
        </Grid>

        <Grid item xs={12}>
          <TextField
            label="Temporary Password"
            type="password"
            fullWidth
            size="small"
            required
            helperText="User must change password on first login"
            value={formData.password}
            onChange={(e) =>
              setFormData({ ...formData, password: e.target.value })
            }
          />
        </Grid>

        <Grid item xs={6}>
          <FormControl fullWidth size="small">
            <InputLabel>Role</InputLabel>
            <Select
              value={formData.role}
              label="Role"
              onChange={(e) =>
                setFormData({
                  ...formData,
                  role: e.target.value,
                  managerType: '',
                  managerId: ''
                })
              }
            >
              {ROLE_OPTIONS.map((role) => (
                <MenuItem key={role.value} value={role.value}>
                  {role.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>

        <Grid item xs={6}>
          <TextField
            label="Department"
            fullWidth
            size="small"
            value={formData.department}
            onChange={(e) =>
              setFormData({ ...formData, department: e.target.value })
            }
          />
        </Grid>

        {/* MANAGER EXTRA FIELD */}
        {isManager && (
          <Grid item xs={6}>
            <FormControl fullWidth size="small">
              <InputLabel>Manager Type</InputLabel>
              <Select
                value={formData.managerType}
                label="Manager Type"
                onChange={(e) =>
                  setFormData({ ...formData, managerType: e.target.value })
                }
              >
                {MANAGER_TYPE_OPTIONS.map((type) => (
                  <MenuItem key={type.value} value={type.value}>
                    {type.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
        )}

        {/* STAFF EXTRA FIELDS */}
        {isStaff && (
          <>
            <Grid item xs={6}>
              <FormControl fullWidth size="small">
                <InputLabel>Manager Type</InputLabel>
                <Select
                  value={formData.managerType}
                  label="Manager Type"
                  onChange={(e) =>
                    setFormData({ ...formData, managerType: e.target.value })
                  }
                >
                  {MANAGER_TYPE_OPTIONS.map((type) => (
                    <MenuItem key={type.value} value={type.value}>
                      {type.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            <Grid item xs={6}>
              <Autocomplete
                options={managerOptions}
                getOptionLabel={(option) =>
                  `${option.firstName} ${option.lastName}`
                }
                onChange={(e, value) =>
                  setFormData({
                    ...formData,
                    managerId: value?.id || ''
                  })
                }
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Manager Name"
                    size="small"
                    required
                  />
                )}
              />
            </Grid>
          </>
        )}

        <Grid item xs={12}>
          <Button variant="contained" onClick={handleSubmit}>
            Create User
          </Button>
        </Grid>
      </Grid>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ open: false, message: '', severity: 'success' })}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setSnackbar({ open: false, message: '', severity: 'success' })}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </div>
  );
}
