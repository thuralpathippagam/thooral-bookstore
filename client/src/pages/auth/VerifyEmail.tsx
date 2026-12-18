import { useEffect, useState } from "react";
import { Alert, Button, CircularProgress, Stack, Typography } from "@mui/material";
import { Link, useParams } from "react-router-dom";
import { verifyRegistrationToken } from "../../services/authService";
import AuthSuccess from "../../components/common/AuthSuccess";
import { getErrorMessage } from "../../utils/getErrorMessage";

const VerifyEmail = () => {
  const { token } = useParams();
  const [status, setStatus] = useState<"loading" | "success" | "error">(token ? "loading" : "error");
  const [message, setMessage] = useState(token ? "Verifying your email address..." : "The verification link is incomplete.");

  useEffect(() => {
    if (!token) return;

    void verifyRegistrationToken(token)
      .then((result) => {
        setStatus("success");
        setMessage(result.message || "Email verified successfully.");
      })
      .catch((error: unknown) => {
        setStatus("error");
        setMessage(getErrorMessage(error, "This verification link is invalid or has expired."));
      });
  }, [token]);

  if (status === "success") return <AuthSuccess title="மின்னஞ்சல் உறுதிசெய்யப்பட்டது!" description="உங்கள் கணக்கு தயார். இப்போது உள்நுழைந்து உங்கள் வாசிப்புப் பயணத்தைத் தொடங்குங்கள்." />;

  return (
    <Stack spacing={2.5} sx={{ alignItems: "stretch" }}>
      <Typography variant="h5" sx={{ fontWeight: 800 }}>Email verification</Typography>
      {status === "loading" && <CircularProgress sx={{ alignSelf: "center" }} />}
      {status !== "loading" && <Alert severity={status}>{message}</Alert>}

      {status === "error" && <Button component={Link} to="/register" variant="outlined">Return to registration</Button>}
    </Stack>
  );
};

export default VerifyEmail;
