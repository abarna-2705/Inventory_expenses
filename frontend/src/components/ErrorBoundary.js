import React from 'react';
import { Box, Typography, Button, Container, Paper } from '@mui/material';
import { ErrorOutline as ErrorIcon } from '@mui/icons-material';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = '/dashboard';
  };

  render() {
    if (this.state.hasError) {
      return (
        <Container component="main" maxWidth="sm">
          <Box
            sx={{
              marginTop: 8,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <Paper elevation={3} sx={{ padding: 4, width: '100%' }}>
              <Box sx={{ textAlign: 'center' }}>
                <ErrorIcon
                  sx={{
                    fontSize: 64,
                    color: 'error.main',
                    mb: 2,
                  }}
                />
                <Typography variant="h5" color="error" gutterBottom>
                  Oops! Something went wrong
                </Typography>
                <Typography variant="body2" color="textSecondary" sx={{ my: 2 }}>
                  We encountered an unexpected error. Please try refreshing the page or
                  navigating back to the dashboard.
                </Typography>
                <Box sx={{ mt: 3, display: 'flex', gap: 1 }}>
                  <Button
                    variant="contained"
                    onClick={this.handleReset}
                    fullWidth
                  >
                    Go to Dashboard
                  </Button>
                  <Button
                    variant="outlined"
                    onClick={() => window.location.reload()}
                    fullWidth
                  >
                    Refresh Page
                  </Button>
                </Box>
              </Box>
            </Paper>
          </Box>
        </Container>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
