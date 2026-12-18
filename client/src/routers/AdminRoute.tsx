import { Navigate, Outlet } from "react-router-dom";
import { Box, CircularProgress } from "@mui/material";
import { useSelector } from "react-redux";

import type { RootState } from "../store/store";

const AdminRoute = () => {
  const { user, initialized } = useSelector((state: RootState) => state.auth);

  if (!initialized) {
    return (
      <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== "admin" && !(user.role === "staff" && user.staffApproval === "approved")) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

export default AdminRoute;
