import React from "react";
import {
  Container,
  Paper,
  Typography,
  Box,
  Divider,
} from "@mui/material";

const DeleteGooglePlayPage = () => {
  return (
    <>

      <Container maxWidth="md" sx={{ py: 5 }}>
        <Paper elevation={3} sx={{ p: 4 }}>
          <Typography variant="h4" gutterBottom>
            Account Deletion Request
          </Typography>

          <Typography variant="body1" paragraph>
            Users of the Inventory & Expense Management application may
            request account deletion by contacting the system administrator.
          </Typography>

          <Divider sx={{ my: 3 }} />

          <Typography variant="h6" gutterBottom>
            How to Request Account Deletion
          </Typography>

          <Typography variant="body1" paragraph>
            To request deletion of your account and associated data,
            please send an email to:
          </Typography>

          <Typography
            variant="body1"
            sx={{ fontWeight: "bold", mb: 2 }}
          >
            dinesh@ninjacorp.in
          </Typography>

          <Typography variant="body1" paragraph>
            Include the following information:
          </Typography>

          <ul>
            <li>Your Full Name</li>
            <li>Employee ID (if applicable)</li>
            <li>Registered Email Address</li>
            <li>Reason for Deletion Request</li>
          </ul>

          <Divider sx={{ my: 3 }} />

          <Typography variant="h6" gutterBottom>
            Data That Will Be Deleted
          </Typography>

          <ul>
            <li>User Profile Information</li>
            <li>Account Credentials</li>
            <li>Travel Requests</li>
            <li>Expense Records</li>
            <li>Advance Requests</li>
            <li>Uploaded Documents</li>
          </ul>

          <Divider sx={{ my: 3 }} />

          <Typography variant="h6" gutterBottom>
            Data Retention
          </Typography>

          <Typography variant="body1" paragraph>
            Certain financial, accounting, audit, or compliance records
            may be retained where required by applicable laws,
            regulations, or company policies.
          </Typography>

          <Divider sx={{ my: 3 }} />

          <Typography variant="h6" gutterBottom>
            Processing Time
          </Typography>

          <Typography variant="body1">
            Account deletion requests are reviewed by the CEO/System
            Administrator and are normally processed within 30 days of
            approval.
          </Typography>

          <Box sx={{ mt: 4 }}>
            <Typography variant="caption" color="text.secondary">
              Inventory & Expense Management System
            </Typography>
          </Box>
        </Paper>
      </Container>
    </>
  );
};

export default DeleteGooglePlayPage;