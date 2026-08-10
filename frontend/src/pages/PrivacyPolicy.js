import React from "react";
import {
    Container,
    Paper,
    Typography,
    Box,
    Divider,
} from "@mui/material";

const PrivacyPolicyPage = () => {
    return (
        <>

            <Container maxWidth="md" sx={{ py: 5 }}>
                <Paper elevation={3} sx={{ p: 4 }}>
                    <Typography variant="h4" gutterBottom>
                        Privacy Policy
                    </Typography>

                    <Typography variant="body1" paragraph>
                        This Privacy Policy explains how the Inventory & Expense
                        Management System collects, uses, stores, and protects user
                        information.
                    </Typography>

                    <Divider sx={{ my: 3 }} />

                    <Typography variant="h6" gutterBottom>
                        Information We Collect
                    </Typography>

                    <ul>
                        <li>Name and employee information</li>
                        <li>Email address</li>
                        <li>Mobile number</li>
                        <li>Expense and travel request details</li>
                        <li>Uploaded documents and receipts</li>
                        <li>Login and account information</li>
                    </ul>

                    <Divider sx={{ my: 3 }} />

                    <Typography variant="h6" gutterBottom>
                        How We Use Your Information
                    </Typography>

                    <ul>
                        <li>Manage employee accounts</li>
                        <li>Process expense claims</li>
                        <li>Process travel and accommodation requests</li>
                        <li>Generate reports and approvals</li>
                        <li>Improve application performance and security</li>
                    </ul>

                    <Divider sx={{ my: 3 }} />

                    <Typography variant="h6" gutterBottom>
                        Data Sharing
                    </Typography>

                    <Typography variant="body1" paragraph>
                        We do not sell, rent, or trade personal information to third
                        parties. Information is only accessible to authorized company
                        personnel involved in approval and management processes.
                    </Typography>

                    <Divider sx={{ my: 3 }} />

                    <Typography variant="h6" gutterBottom>
                        Data Security
                    </Typography>

                    <Typography variant="body1" paragraph>
                        We use industry-standard security measures and encrypted
                        connections (HTTPS) to protect user data during transmission
                        and storage.
                    </Typography>

                    <Divider sx={{ my: 3 }} />

                    <Typography variant="h6" gutterBottom>
                        Data Retention
                    </Typography>

                    <Typography variant="body1" paragraph>
                        User information and financial records may be retained as
                        required for business operations, auditing, legal, or
                        regulatory purposes.
                    </Typography>

                    <Divider sx={{ my: 3 }} />

                    <Typography variant="h6" gutterBottom>
                        Account Deletion
                    </Typography>

                    <Typography variant="body1" paragraph>
                        Users may request account deletion by contacting the system
                        administrator. Approved deletion requests are processed in
                        accordance with company policies and applicable regulations.
                    </Typography>

                    <Divider sx={{ my: 3 }} />

                    <Typography variant="h6" gutterBottom>
                        Contact Us
                    </Typography>

                    <Typography variant="body1">
                        For questions regarding this Privacy Policy, please contact:
                    </Typography>

                    <Typography
                        variant="body1"
                        sx={{ fontWeight: "bold", mt: 1 }}
                    >
                        dinesh@ninjacorp.in
                    </Typography>

                    <Box sx={{ mt: 4 }}>
                        <Typography variant="caption" color="text.secondary">
                            Last Updated: June 2026
                        </Typography>
                    </Box>
                </Paper>
            </Container>
        </>

    );
};

export default PrivacyPolicyPage;
