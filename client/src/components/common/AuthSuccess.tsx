import { useEffect, useRef } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { Link, useLocation } from "react-router-dom";

interface AuthSuccessProps {
  title: string;
  description: string;
}

const AuthSuccess = ({ title, description }: AuthSuccessProps) => {
  const heading = useRef<HTMLHeadingElement>(null);
  const location = useLocation();

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <Stack spacing={3} sx={{ alignItems: "center", textAlign: "center", py: 2 }}>
      <Box
        sx={{
          width: 76,
          height: 76,
          display: "grid",
          placeItems: "center",
          borderRadius: "50%",
          color: "success.main",
          bgcolor: (theme) => alpha(theme.palette.success.main, 0.08),
          border: "1px solid",
          borderColor: (theme) => alpha(theme.palette.success.main, 0.18),
        }}
      >
        <CheckCircleOutlineRoundedIcon aria-hidden="true" sx={{ fontSize: 38 }} />
      </Box>
      <Box>
        <Typography
          ref={heading}
          component="h1"
          variant="h5"
          tabIndex={-1}
          sx={{ fontWeight: 700, lineHeight: 1.65, outline: "none" }}
        >
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5, lineHeight: 1.9 }}>
          {description}
        </Typography>
      </Box>
      <Button
        component={Link}
        to="/login"
        state={location.state}
        replace
        variant="contained"
        size="large"
        fullWidth
        endIcon={<ArrowForwardRoundedIcon />}
        sx={{ maxWidth: 300 }}
      >
        உள்நுழையச் செல்லவும்
      </Button>
    </Stack>
  );
};

export default AuthSuccess;
