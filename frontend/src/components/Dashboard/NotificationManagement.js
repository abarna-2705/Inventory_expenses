import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  RadioGroup,
  FormControlLabel,
  Radio,
  TextField,
  Checkbox,
  Button,
  Stack,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Chip,
  Alert,
  CircularProgress,
  Dialog,DialogTitle, DialogActions,DialogContent
} from '@mui/material';
import { notificationContactsAPI } from '../../services/api';

const EMAIL_DOMAINS = ['ninjamedia.in', 'ninjacorp.in'];

const initialPhoneForm = {
  name: '',
  phone: '',
  allowWhatsApp: true,
  notes: '',
};

const initialEmailForm = {
  name: '',
  emailLocalPart: '',
  domain: EMAIL_DOMAINS[0],
  notes: '',
};

const NotificationManagement = () => {
  const [viewType, setViewType] = useState('phone');
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [phoneForm, setPhoneForm] = useState(initialPhoneForm);
  const [emailForm, setEmailForm] = useState(initialEmailForm);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [pendingDeleteContact, setPendingDeleteContact] = useState(null);
  const [isDeletingContact, setIsDeletingContact] = useState(false);

  const loadContacts = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await notificationContactsAPI.list();
      setContacts(data?.data?.contacts || []);
    } catch (error) {
      console.error('Failed to load notification contacts', error);
      setFeedback({ type: 'error', message: 'Unable to load notification contacts. Please try again.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  const filteredContacts = useMemo(() => {
    return contacts.filter((contact) => contact.contactType === (viewType === 'phone' ? 'phone' : 'email'));
  }, [contacts, viewType]);

  const resetForms = () => {
    setPhoneForm(initialPhoneForm);
    setEmailForm(initialEmailForm);
    setEditingId(null);
  };

  const handleViewTypeChange = (event) => {
    const nextType = event.target.value;
    setViewType(nextType);
    setFeedback(null);
    setEditingId(null);
    if (nextType === 'phone') {
      setPhoneForm(initialPhoneForm);
    } else {
      setEmailForm(initialEmailForm);
    }
  };

  const handlePhoneInputChange = (event) => {
    const { name, value, checked, type } = event.target;
    setPhoneForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleEmailInputChange = (event) => {
    const { name, value } = event.target;
    setEmailForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleEdit = (contact) => {
    setFeedback(null);
    setEditingId(contact.id);
    setViewType(contact.contactType);

    if (contact.contactType === 'phone') {
      setPhoneForm({
        name: contact.name || '',
        phone: contact.phone || '',
        allowWhatsApp: Boolean(contact.allowWhatsApp),
        notes: contact.notes || '',
      });
    } else {
      const [localPart = '', domain = EMAIL_DOMAINS[0]] = (contact.email || '').split('@');
      setEmailForm({
        name: contact.name || '',
        emailLocalPart: localPart,
        domain: EMAIL_DOMAINS.includes(domain) ? domain : EMAIL_DOMAINS[0],
        notes: contact.notes || '',
      });
    }
  };

  const handleDelete = (contactId) => {
    setFeedback(null);
    const contact = contacts.find((c) => c.id === contactId);
    setPendingDeleteContact(contact || { id: contactId });
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteContact) return;
    const contactId = pendingDeleteContact.id;
    setIsDeletingContact(true);
    try {
      await notificationContactsAPI.remove(contactId);
      setFeedback({ type: 'success', message: 'Contact removed successfully.' });
      if (editingId === contactId) {
        resetForms();
      }
      loadContacts();
    } catch (error) {
      console.error('Failed to delete contact', error);
      setFeedback({ type: 'error', message: error.response?.data?.message || 'Failed to delete contact.' });
    } finally {
      setIsDeletingContact(false);
      setDeleteConfirmOpen(false);
      setPendingDeleteContact(null);
    }
  };

  const handleCancelDelete = () => {
    setDeleteConfirmOpen(false);
    setPendingDeleteContact(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFeedback(null);

    const isPhone = viewType === 'phone';
    const payload = {
      name: isPhone ? phoneForm.name.trim() : emailForm.name.trim(),
      contactType: isPhone ? 'phone' : 'email',
      notes: (isPhone ? phoneForm.notes : emailForm.notes)?.trim() || undefined,
    };

    if (!payload.name) {
      setFeedback({ type: 'error', message: 'Name is required.' });
      return;
    }

    if (isPhone) {
      const normalizedPhone = phoneForm.phone.trim();
      if (!normalizedPhone) {
        setFeedback({ type: 'error', message: 'Phone number is required.' });
        return;
      }
      payload.phone = normalizedPhone;
      payload.allowWhatsApp = Boolean(phoneForm.allowWhatsApp);
    } else {
      const localPart = emailForm.emailLocalPart.trim();
      if (!localPart) {
        setFeedback({ type: 'error', message: 'Email username is required.' });
        return;
      }
      payload.email = `${localPart}@${emailForm.domain}`.toLowerCase();
    }

    try {
      setSubmitting(true);
      if (editingId) {
        await notificationContactsAPI.update(editingId, payload);
        setFeedback({ type: 'success', message: 'Contact updated successfully.' });
      } else {
        await notificationContactsAPI.create(payload);
        setFeedback({ type: 'success', message: 'Contact added successfully.' });
      }
      resetForms();
      loadContacts();
    } catch (error) {
      console.error('Failed to save contact', error);
      const apiMessage = error.response?.data?.message;
      setFeedback({ type: 'error', message: apiMessage || 'Failed to save contact. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const renderPhoneForm = () => (
    <Stack spacing={3}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>CONTACT NAME</Typography>
        <TextField
          name="name"
          placeholder="Enter contact name"
          value={phoneForm.name}
          onChange={handlePhoneInputChange}
          fullWidth
          required
          sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
        />
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>WHATSAPP NUMBER</Typography>
        <TextField
          name="phone"
          placeholder="+919876543210"
          value={phoneForm.phone}
          onChange={handlePhoneInputChange}
          fullWidth
          required
          helperText="Enter number in international format, e.g., +919876543210"
          sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
        />
      </Box>
      <FormControlLabel
        control={(
          <Checkbox
            name="allowWhatsApp"
            checked={phoneForm.allowWhatsApp}
            onChange={handlePhoneInputChange}
            sx={{ color: '#0085db', '&.Mui-checked': { color: '#0085db' } }}
          />
        )}
        label={<Typography sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 600, fontSize: '14px', color: '#2A3547' }}>WhatsApp</Typography>}
      />
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>NOTES</Typography>
        <TextField
          name="notes"
          placeholder="Add any notes here..."
          value={phoneForm.notes}
          onChange={handlePhoneInputChange}
          fullWidth
          multiline
          minRows={2}
          sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
        />
      </Box>
    </Stack>
  );

  const renderEmailForm = () => (
    <Stack spacing={3}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>CONTACT NAME</Typography>
        <TextField
          name="name"
          placeholder="Enter contact name"
          value={emailForm.name}
          onChange={handleEmailInputChange}
          fullWidth
          required
          sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
        />
      </Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, flex: 1 }}>
          <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>EMAIL USERNAME</Typography>
          <TextField
            name="emailLocalPart"
            placeholder="username"
            value={emailForm.emailLocalPart}
            onChange={handleEmailInputChange}
            fullWidth
            required
            helperText="Only enter the part before @"
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
          />
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, flex: 1 }}>
          <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>DOMAIN</Typography>
          <TextField
            name="domain"
            value={emailForm.domain}
            onChange={handleEmailInputChange}
            select
            fullWidth
            SelectProps={{ native: true }}
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
          >
            {EMAIL_DOMAINS.map((domain) => (
              <option key={domain} value={domain}>
                @{domain}
              </option>
            ))}
          </TextField>
        </Box>
      </Stack>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, color: '#5A6A85', ml: 0.5, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>NOTES</Typography>
        <TextField
          name="notes"
          placeholder="Add any notes here..."
          value={emailForm.notes}
          onChange={handleEmailInputChange}
          fullWidth
          multiline
          minRows={2}
          sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px', fontFamily: "'Plus Jakarta Sans', sans-serif" } }}
        />
      </Box>
    </Stack>
  );

  return (
    <Box sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
      <Paper elevation={0} sx={{
        p: 4,
        mb: 4,
        borderRadius: '16px',
        border: '1px solid #EAEFF4',
        background: 'linear-gradient(135deg, #ffffff 0%, #f9f9ff 100%)',
        boxShadow: '0 4px 20px 0 rgba(0,0,0,0.03)'
      }}>
        <Stack spacing={2}>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ width: 4, height: 24, bgcolor: '#0085db', borderRadius: 1 }} />
              <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Add Notification Contact
              </Typography>
            </Box>
          </Box>
          <RadioGroup
            row
            value={viewType}
            onChange={handleViewTypeChange}
            name="contact-type-view"
            sx={{ mb: 2 }}
          >
            <FormControlLabel
              value="phone"
              control={<Radio sx={{ color: '#0085db', '&.Mui-checked': { color: '#0085db' } }} />}
              label={<Typography sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 600, fontSize: '15px', color: '#2A3547' }}>Mobile Number</Typography>}
            />
            <FormControlLabel
              value="email"
              control={<Radio sx={{ color: '#0085db', '&.Mui-checked': { color: '#0085db' } }} />}
              label={<Typography sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 600, fontSize: '15px', color: '#2A3547' }}>Email Address</Typography>}
            />
          </RadioGroup>

          {feedback && (
            <Alert severity={feedback.type} onClose={() => setFeedback(null)}>
              {feedback.message}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit} noValidate>
            <Stack spacing={3}>
              {viewType === 'phone' ? renderPhoneForm() : renderEmailForm()}
              <Stack direction="row" spacing={2} sx={{ pt: 1 }}>
                <Button
                  type="submit"
                  variant="contained"
                  disabled={submitting}
                  sx={{
                    borderRadius: '8px',
                    textTransform: 'none',
                    fontWeight: 700,
                    px: 4,
                    py: 1.25,
                    bgcolor: '#0085db',
                    boxShadow: '0 4px 14px 0 rgba(0, 133, 219, 0.39)',
                    '&:hover': { bgcolor: '#006bbd', boxShadow: 'none' },
                    fontFamily: "'Plus Jakarta Sans', sans-serif"
                  }}
                >
                  {submitting ? 'Saving...' : (editingId ? 'Update Settings' : 'Add Contact')}
                </Button>
                <Button
                  type="button"
                  variant="outlined"
                  onClick={resetForms}
                  disabled={submitting}
                  sx={{
                    borderRadius: '8px',
                    textTransform: 'none',
                    fontWeight: 700,
                    px: 4,
                    py: 1.25,
                    color: '#5A6A85',
                    borderColor: '#EAEFF4',
                    '&:hover': { bgcolor: '#F3F4F6', borderColor: '#EAEFF4' },
                    fontFamily: "'Plus Jakarta Sans', sans-serif"
                  }}
                >
                  Reset
                </Button>
              </Stack>
            </Stack>
          </Box>
        </Stack>
      </Paper>

      <Paper sx={{ p: 3, border: '1px solid #EAEFF4', borderRadius: '16px', elevation: 0 }}>
        <Stack spacing={2}>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ width: 4, height: 24, bgcolor: '#0085db', borderRadius: 1 }} />
              <Typography variant="h6" sx={{ fontWeight: 700, color: '#2A3547', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                {viewType === 'phone' ? 'Configured WhatsApp Numbers' : 'Configured Email Addresses'}
              </Typography>
            </Box>
            <Typography variant="body2" sx={{ color: '#5A6A85', fontWeight: 600, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              {filteredContacts.length} contact{filteredContacts.length === 1 ? '' : 's'}
            </Typography>
          </Box>
          <Divider />

          {loading ? (
            <Box display="flex" justifyContent="center" py={6}>
              <CircularProgress size={32} />
            </Box>
          ) : filteredContacts.length === 0 ? (
            <Box py={4} textAlign="center" color="text.secondary">
              No contacts have been added for this channel yet.
            </Box>
          ) : (
            <Table size="small">
              <TableHead>
                <TableRow sx={{
                  backgroundColor: '#0085db',
                  '& .MuiTableCell-root': {
                    color: 'white',
                    fontWeight: 700,
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                    fontSize: '13px',
                    borderBottom: 'none',
                    py: 2
                  }
                }}>
                  <TableCell width="5%" sx={{ pl: 3 }}>S.No</TableCell>
                  <TableCell>NAME</TableCell>
                  <TableCell>{viewType === 'phone' ? 'MOBILE NUMBER' : 'EMAIL ADDRESS'}</TableCell>
                  <TableCell width="20%">CHANNEL OPTIONS</TableCell>
                  <TableCell width="18%" align="right" sx={{ pr: 3 }}>ACTIONS</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredContacts.map((contact, index) => (
                  <TableRow key={contact.id} hover sx={{ '&:hover': { bgcolor: '#F9FBFF !important' } }}>
                    <TableCell sx={{ pl: 3, fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 600, color: '#5A6A85' }}>{index + 1}</TableCell>
                    <TableCell sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 700, color: '#2A3547' }}>{contact.name}</TableCell>
                    <TableCell sx={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 600, color: '#5A6A85' }}>
                      {contact.contactType === 'phone' ? contact.phone : contact.email}
                      {contact.contactType === 'email' && contact.domain ? (
                        <Typography variant="caption" sx={{ display: 'block', color: '#5A6A85', fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 500 }}>
                          Domain: {contact.domain}
                        </Typography>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={1} flexWrap="wrap">
                        {contact.contactType === 'phone'
                          ? contact.allowWhatsApp && (
                            <Chip
                              label="WhatsApp"
                              size="small"
                              sx={{
                                bgcolor: '#ECF2FF',
                                color: '#0085db',
                                fontWeight: 700,
                                fontFamily: "'Plus Jakarta Sans', sans-serif",
                                borderRadius: '6px'
                              }}
                            />
                          )
                          : <Chip
                            label="Email"
                            size="small"
                            sx={{
                              bgcolor: '#FDEDE8',
                              color: '#FA896B',
                              fontWeight: 700,
                              fontFamily: "'Plus Jakarta Sans', sans-serif",
                              borderRadius: '6px'
                            }}
                          />}
                      </Stack>
                    </TableCell>
                    <TableCell align="right" sx={{ pr: 3 }}>
                      <Stack direction="row" spacing={1} justifyContent="flex-end">
                        <Button
                          variant="outlined"
                          size="small"
                          onClick={() => handleEdit(contact)}
                          sx={{
                            borderRadius: '6px',
                            textTransform: 'none',
                            fontWeight: 600,
                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                            borderColor: '#EAEFF4',
                            color: '#5A6A85',
                            '&:hover': { borderColor: '#0085db', color: '#0085db', bgcolor: '#ECF2FF' }
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="outlined"
                          color="error"
                          size="small"
                          onClick={() => handleDelete(contact.id)}
                          sx={{
                            borderRadius: '6px',
                            textTransform: 'none',
                            fontWeight: 600,
                            fontFamily: "'Plus Jakarta Sans', sans-serif",
                            borderColor: '#FDEDE8',
                            color: '#FA896B',
                            '&:hover': { borderColor: '#FA896B', bgcolor: '#FDEDE8' }
                          }}
                        >
                          Delete
                        </Button>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <Dialog
            open={deleteConfirmOpen}
            onClose={handleCancelDelete}
            maxWidth="xs"
            fullWidth
            PaperProps={{ sx: { borderRadius: '16px', p: 1 } }}
          >
            <DialogTitle sx={{ fontWeight: 800, color: '#2A3547', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Remove Contact?
            </DialogTitle>
            <DialogContent>
              <Typography sx={{ color: '#5A6A85', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Are you sure you want to remove{' '}
                <strong>{pendingDeleteContact?.name || 'this contact'}</strong> from your notification list?
              </Typography>
            </DialogContent>
            <DialogActions sx={{ p: 2, gap: 1 }}>
              <Button
                onClick={handleCancelDelete}
                disabled={isDeletingContact}
                sx={{ color: '#5A6A85', fontWeight: 700, textTransform: 'none', fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Cancel
              </Button>
              <Button
                variant="contained"
                color="error"
                onClick={handleConfirmDelete}
                disabled={isDeletingContact}
                sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700, fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                {isDeletingContact ? 'Removing...' : 'Remove Contact'}
              </Button>
            </DialogActions>
          </Dialog>
        </Stack>
      </Paper>
    </Box>
  );
};

export default NotificationManagement;
