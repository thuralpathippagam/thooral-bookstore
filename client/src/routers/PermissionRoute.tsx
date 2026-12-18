import { Navigate, Outlet } from "react-router-dom";
import { Box, CircularProgress } from "@mui/material";
import { useSelector } from "react-redux";

import type { RootState } from "../store/store";

const PermissionRoute = () => {
  const { user, initialized } = useSelector((state: RootState) => state.auth);

  if (!initialized) {
    return (
      <Box sx={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Admin gets full access
  if (user.role === "admin") {
    return <Outlet />;
  }

  return <Navigate to="/admin" replace />;
};

export default PermissionRoute;
