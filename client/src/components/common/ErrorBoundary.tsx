import { Component, type ErrorInfo, type ReactNode } from "react";
import { Box, Button, Container, Paper, Stack, Typography } from "@mui/material";
import { surfaces } from "../../design-system/theme/surfaces";

interface ErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Unhandled UI Error:", error, errorInfo);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <Box sx={{ minHeight: "70vh", display: "grid", placeItems: "center", py: 6, bgcolor: "background.default" }}>
        <Container maxWidth="sm">
          <Paper
            variant="outlined"
            sx={{
              p: { xs: 3, sm: 4 },
              textAlign: "center",
              borderRadius: 3,
              bgcolor: surfaces.subtle,
              borderColor: surfaces.border,
            }}
          >
            <Typography component="h1" sx={{ fontSize: { xs: 20, sm: 24 }, fontWeight: 800, color: "primary.dark", mb: 1.5 }}>
              ஏதோ தவறு ஏற்பட்டுள்ளது
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 3, lineHeight: 1.8 }}>
              பக்கத்தை ஏற்றுவதில் எதிர்பாராத சிக்கல் ஏற்பட்டது. தயவுசெய்து பக்கத்தைப் புதுப்பித்து மீண்டும் முயற்சிக்கவும்.
            </Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} useFlexGap sx={{ justifyContent: "center" }}>
              <Button variant="contained" onClick={() => window.location.reload()}>
                மீண்டும் முயற்சிக்கவும்
              </Button>
              <Button
                variant="outlined"
                onClick={() => {
                  window.location.href = "/";
                }}
              >
                முகப்புப் பக்கத்திற்குச் செல்க
              </Button>
            </Stack>
          </Paper>
        </Container>
      </Box>
    );
  }
}

export default ErrorBoundary;
