import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CircularProgress,
  FormControlLabel,
  Paper,
  Snackbar,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  MenuItem,
  Typography,
} from '@mui/material';
import { approvalFlowSettingsAPI } from '../../services/api';

const ApprovalManagement = () => {
  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const response = await approvalFlowSettingsAPI.getSettings();
      const data = response.data?.data || response.data || [];
      setSettings(data.map((setting) => ({
        ...setting,
        ceoAmountThreshold: setting.ceoAmountThreshold?.toString?.() ?? '0',
        ceoComparison: setting.ceoComparison || 'gte'
      })));
    } catch (error) {
      setSnackbar({
        open: true,
        message: error?.response?.data?.message || error.message || 'Unable to load approval settings.',
        severity: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleToggleChange = async (module, enabled) => {
    const row = settings.find((item) => item.module === module);
    if (!row) return;

    setSaving((prev) => ({ ...prev, [module]: true }));
    setSnackbar({ open: false, message: '', severity: 'success' });

    try {
      const payload = {
        ceoApprovalEnabled: enabled,
        ceoAmountThreshold: Number(row.ceoAmountThreshold) || 0,
        ceoComparison: row.ceoComparison || 'gte'
      };
      const response = await approvalFlowSettingsAPI.updateSetting(module, payload);
      setSettings((prev) => prev.map((item) => (item.module === module ? {
        ...item,
        ceoApprovalEnabled: response.data?.data?.ceoApprovalEnabled ?? payload.ceoApprovalEnabled,
        ceoAmountThreshold: String(response.data?.data?.ceoAmountThreshold ?? payload.ceoAmountThreshold),
        ceoComparison: response.data?.data?.ceoComparison ?? payload.ceoComparison
      } : item)));
      setSnackbar({ open: true, message: 'Approval setting updated.', severity: 'success' });
    } catch (error) {
      setSnackbar({
        open: true,
        message: error?.response?.data?.message || error.message || 'Unable to update setting.',
        severity: 'error',
      });
    } finally {
      setSaving((prev) => ({ ...prev, [module]: false }));
    }
  };

  const handleThresholdChange = (module, value) => {
    setSettings((prev) => prev.map((item) => (item.module === module ? { ...item, ceoAmountThreshold: value } : item)));
  };

  const handleComparisonChange = (module, value) => {
    setSettings((prev) => prev.map((item) => (item.module === module ? { ...item, ceoComparison: value } : item)));
  };

  const handleSaveThreshold = async (module) => {
    const row = settings.find((item) => item.module === module);
    if (!row) return;

    setSaving((prev) => ({ ...prev, [module]: true }));
    setSnackbar({ open: false, message: '', severity: 'success' });

    try {
      const payload = {
        ceoApprovalEnabled: row.ceoApprovalEnabled,
        ceoAmountThreshold: Number(row.ceoAmountThreshold) || 0,
        ceoComparison: row.ceoComparison || 'gte'
      };
      const response = await approvalFlowSettingsAPI.updateSetting(module, payload);
      setSettings((prev) => prev.map((item) => (item.module === module ? {
        ...item,
        ceoAmountThreshold: String(response.data?.data?.ceoAmountThreshold ?? payload.ceoAmountThreshold),
        ceoComparison: response.data?.data?.ceoComparison ?? payload.ceoComparison
      } : item)));
      setSnackbar({ open: true, message: 'Threshold updated successfully.', severity: 'success' });
    } catch (error) {
      setSnackbar({
        open: true,
        message: error?.response?.data?.message || error.message || 'Unable to save threshold.',
        severity: 'error',
      });
    } finally {
      setSaving((prev) => ({ ...prev, [module]: false }));
    }
  };

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4" sx={{ mb: 3, fontWeight: 700 }}>
        Approval Flow Management
      </Typography>
      <Typography variant="body1" sx={{ mb: 4, color: '#5a6378' }}>
        Configure CEO approval requirements for each request workflow. Use the toggle to enable or disable CEO approval and set the minimum amount threshold.
      </Typography>

      <Card elevation={0} sx={{ borderRadius: '16px', border: '1px solid #E4E7EB' }}>
        <CardHeader title="CEO Approval Settings" />
        <CardContent>
          {loading ? (
            <Box sx={{ py: 8, display: 'flex', justifyContent: 'center' }}>
              <CircularProgress />
            </Box>
          ) : (
            <TableContainer component={Paper} elevation={0} sx={{ borderRadius: '12px' }}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Module</TableCell>
                    <TableCell align="center">CEO Approval Enabled</TableCell>
                    <TableCell align="center">Amount Threshold (₹)</TableCell>
                    <TableCell align="center">Comparator</TableCell>
                    <TableCell align="center">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {settings.map((setting) => (
                    <TableRow key={setting.module} hover>
                      <TableCell sx={{ fontWeight: 700 }}>{setting.module}</TableCell>
                      <TableCell align="center">
                        <FormControlLabel
                          control={
                            <Switch
                              checked={Boolean(setting.ceoApprovalEnabled)}
                              onChange={(event) => handleToggleChange(setting.module, event.target.checked)}
                              color="primary"
                              disabled={Boolean(saving[setting.module])}
                            />
                          }
                          label={setting.ceoApprovalEnabled ? 'Enabled' : 'Disabled'}
                          labelPlacement="end"
                          sx={{ ml: 0 }}
                        />
                      </TableCell>
                      <TableCell align="center" sx={{ minWidth: 180 }}>
                        <TextField
                          size="small"
                          type="number"
                          value={setting.ceoAmountThreshold}
                          onKeyDown={(e) => {
                            // Block minus, plus, e and E
                            if (["-", "+", "e", "E"].includes(e.key)) {
                              e.preventDefault();
                            }
                          }}
                          onChange={(event) => {
                            const value = event.target.value;

                            // Allow empty value or 0 and positive values only
                            if (value === "" || Number(value) >= 0) {
                              handleThresholdChange(
                                setting.module,
                                value
                              );
                            }
                          }}
                          inputProps={{
                            min: 0,
                            step: "0.01",
                          }}
                          fullWidth
                        />
                      </TableCell>
                      <TableCell align="center" sx={{ minWidth: 160 }}>
                        <TextField
                          select
                          size="small"
                          value={setting.ceoComparison || 'gte'}
                          onChange={(e) => handleComparisonChange(setting.module, e.target.value)}
                          fullWidth
                        >
                          <MenuItem value="gt">&gt;</MenuItem>
                          <MenuItem value="gte">≥</MenuItem>
                          <MenuItem value="eq">=</MenuItem>
                          <MenuItem value="lte">≤</MenuItem>
                          <MenuItem value="lt">&lt;</MenuItem>
                        </TextField>
                      </TableCell>
                      <TableCell align="center">
                        <Button
                          variant="contained"
                          color="primary"
                          size="small"
                          onClick={() => handleSaveThreshold(setting.module)}
                          disabled={Boolean(saving[setting.module])}
                          sx={{ textTransform: 'none' }}
                        >
                          {saving[setting.module] ? 'Saving…' : 'Save'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default ApprovalManagement;
