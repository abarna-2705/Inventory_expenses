import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Divider,
  FormControlLabel,
  Grid,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import NotificationManagement from '../components/Dashboard/NotificationManagement';

const Settings = () => {
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [inventoryAlerts, setInventoryAlerts] = useState(true);
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(null);

  const handleToggleChange = (setter) => (event) => {
    setter(event.target.checked);
    setSuccess(null);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setSaving(true);
    setSuccess(null);

    // Pretend to save the settings for now – integrate with backend later.
    setTimeout(() => {
      setSaving(false);
      setSuccess('Settings updated.');
    }, 500);
  };

  return (
    <Box sx={{ p: 4, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <Typography variant="h4" sx={{ mb: 4, fontWeight: 800, color: '#2A3547', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        Settings
      </Typography>

      <Grid container spacing={4}>
        <Grid item xs={12} md={7}>
          <NotificationManagement />
        </Grid>

        <Grid item xs={12} md={5}>
          <Stack spacing={4}>
            {/* Notifications Preferences */}
            <Card elevation={0} sx={{ borderRadius: '16px', border: '1px solid #EAEFF4' }}>
              <CardHeader
                title={<Typography sx={{ fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Notifications Preferences</Typography>}
                subheader={<Typography variant="body2" sx={{ color: '#5A6A85', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Decide how we notify you about important events.</Typography>}
              />
              <Divider />
              <CardContent>
                <Box component="form" onSubmit={handleSubmit}>
                  <Stack spacing={3}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={emailNotifications}
                          onChange={handleToggleChange(setEmailNotifications)}
                          sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: '#0085db' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: '#0085db' } }}
                        />
                      }
                      label={<Typography sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '14px', fontWeight: 600 }}>Send a summary email when inventory changes</Typography>}
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={inventoryAlerts}
                          onChange={handleToggleChange(setInventoryAlerts)}
                          sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: '#0085db' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: '#0085db' } }}
                        />
                      }
                      label={<Typography sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '14px', fontWeight: 600 }}>Alert me when an item hits the low-stock threshold</Typography>}
                    />
                    <Box sx={{ mt: 1 }}>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>LOW STOCK THRESHOLD</Typography>
                      <TextField
                        type="number"
                        value={lowStockThreshold}
                        onChange={(event) => setLowStockThreshold(event.target.value)}
                        inputProps={{ min: 1, max: 100 }}
                        fullWidth
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', fontFamily: "'Plus Jakarta Sans', sans-serif" }, mt: 0.5 }}
                      />
                    </Box>

                    {success ? (
                      <Alert severity="success" sx={{ borderRadius: '8px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{success}</Alert>
                    ) : null}

                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', pt: 1 }}>
                      <Button 
                        type="submit" 
                        variant="contained" 
                        disabled={saving}
                        sx={{ 
                          borderRadius: '8px', 
                          textTransform: 'none', 
                          fontWeight: 700, 
                          px: 3, 
                          bgcolor: '#0085db',
                          boxShadow: '0 4px 14px 0 rgba(0, 133, 219, 0.39)',
                          '&:hover': { bgcolor: '#006bbd', boxShadow: 'none' },
                          fontFamily: "'Plus Jakarta Sans', sans-serif"
                        }}
                      >
                        {saving ? 'Saving...' : 'Save preferences'}
                      </Button>
                    </Box>
                  </Stack>
                </Box>
              </CardContent>
            </Card>

            {/* Integrations */}
            <Card elevation={0} sx={{ borderRadius: '16px', border: '1px solid #EAEFF4' }}>
              <CardHeader 
                title={<Typography sx={{ fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Integrations</Typography>} 
                subheader={<Typography variant="body2" sx={{ color: '#5A6A85', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Connect third-party tools.</Typography>} 
              />
              <Divider />
              <CardContent>
                <Typography variant="body2" sx={{ color: '#5A6A85', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  API keys and integration workflows will live here. For now, reach out to the
                  engineering team to enable additional systems.
                </Typography>
              </CardContent>
            </Card>

            {/* Danger Zone */}
            <Card elevation={0} sx={{ borderRadius: '16px', border: '1px solid #FDEDE8' }}>
              <CardHeader 
                title={<Typography sx={{ fontWeight: 700, color: '#FA896B', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Danger Zone</Typography>} 
                subheader={<Typography variant="body2" sx={{ color: '#FA896B', opacity: 0.8, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Maintenance actions</Typography>} 
              />
              <Divider sx={{ borderColor: '#FDEDE8' }} />
              <CardContent>
                <Typography variant="body2" sx={{ color: '#FA896B', mb: 3, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Need to reset your sandbox data or refresh analytics? These actions will be
                  available here soon.
                </Typography>
                <Button 
                  variant="outlined" 
                  disabled 
                  fullWidth
                  sx={{ 
                    borderRadius: '8px', 
                    textTransform: 'none', 
                    fontWeight: 700,
                    borderColor: '#FDEDE8',
                    color: '#FA896B',
                    '&.Mui-disabled': { borderColor: '#FDEDE8', color: '#FA896B', opacity: 0.5 },
                    fontFamily: "'Plus Jakarta Sans', sans-serif"
                  }}
                >
                  Coming Soon
                </Button>
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>
    </Box>
  );
};

export default React.memo(Settings);
