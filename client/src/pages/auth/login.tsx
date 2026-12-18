import PasswordInput from "../../components/common/PasswordInput";
import PolicyLinks from "../../components/PolicyLinks";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Alert, Box, CircularProgress, Divider, Link, Stack, Typography } from "@mui/material";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import type { CredentialResponse } from "@react-oauth/google";
import { useDispatch } from "react-redux";
import { AppButton, AppInput } from "../../design-system";
import type { AppDispatch } from "../../store/store";
import { googleLogin, login } from "../../store/slices/authSlice";

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch<AppDispatch>();
  const from = location.state?.from
    ? location.state.from.pathname + location.state.from.search
    : "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pendingMethod, setPendingMethod] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState("");
  const googleContainer = useRef<HTMLDivElement>(null);
  const submitting = useRef(false);
  const [googleWidth, setGoogleWidth] = useState(0);
  const loading = pendingMethod !== null;

  useEffect(() => {
    const container = googleContainer.current;
    if (!container) return;
    const observer = new ResizeObserver(([entry]) => {
      setGoogleWidth(Math.floor(Math.min(entry.contentRect.width, 400)));
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setError("");
    setPendingMethod("email");
    try {
      await dispatch(login({ email, password })).unwrap();
      navigate(from, { replace: true });
    } catch (error: unknown) {
      setError(typeof error === "string" ? error : "உள்நுழைய முடியவில்லை. மீண்டும் முயற்சிக்கவும்.");
    } finally {
      submitting.current = false;
      setPendingMethod(null);
    }
  };

  const handleGoogleSuccess = async (response: CredentialResponse) => {
    if (submitting.current) return;
    setError("");
    if (!response.credential) {
      setError("Google மூலம் உள்நுழைய முடியவில்லை. மீண்டும் முயற்சிக்கவும்.");
      return;
    }
    submitting.current = true;
    setPendingMethod("google");
    try {
      await dispatch(googleLogin(response.credential)).unwrap();
      navigate(from, { replace: true });
    } catch (error: unknown) {
      setError(typeof error === "string" ? error : "Google மூலம் உள்நுழைய முடியவில்லை. மீண்டும் முயற்சிக்கவும்.");
    } finally {
      submitting.current = false;
      setPendingMethod(null);
    }
  };

  return (
    <Stack
      spacing={1.5}
      aria-busy={loading}
    >
      <Box>
        <Typography component="h1" variant="h5" sx={{ fontWeight: 800, fontSize: { xs: "1.7rem", md: "1.9rem" }, lineHeight: 1.2, mb: 1, color: "primary.dark" }}>
          மீண்டும் வரவேற்கிறோம்
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ fontSize: 14, lineHeight: 1.8 }}>
          தொடர்ந்து நூல்கள் வாங்க உள்நுழையுங்கள்.
        </Typography>
      </Box>

      {error && <Alert severity="error">{error}</Alert>}

      <Stack component="form" spacing={1.25} onSubmit={handleSubmit}>
        <AppInput
          label="மின்னஞ்சல்"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={loading}
          required
          sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, backgroundColor: "rgba(255,255,255,0.7)" } }}
        />
        <PasswordInput
          label="கடவுச்சொல்"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={loading}
          required
          sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, backgroundColor: "rgba(255,255,255,0.7)" } }}
        />
        <Box sx={{ textAlign: "right" }}>
          <Link component={RouterLink} to="/forgot-password" underline="hover" variant="body2" sx={{ color: "primary.main", fontWeight: 600 }}>
            கடவுச்சொல்லை மறந்துவிட்டீர்களா?
          </Link>
        </Box>
        <AppButton
          type="submit"
          variant="contained"
          size="large"
          fullWidth
          sx={{ width: "100%", maxWidth: "100%", alignSelf: "center", borderRadius: 2, py: 1.2, fontSize: 15 }}
          disabled={loading}
          startIcon={pendingMethod === "email" ? <CircularProgress size={18} color="inherit" /> : undefined}
        >
          {pendingMethod === "email" ? "உள்நுழைகிறது…" : "உள்நுழைக"}
        </AppButton>
      </Stack>

      <Divider>
        <Typography variant="body2" color="text.secondary" sx={{ px: 1 }}>
          அல்லது
        </Typography>
      </Divider>

      <Stack spacing={1} sx={{ textAlign: "center" }}>
        <Box ref={googleContainer} sx={{ width: "100%", minHeight: 44, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {loading ? (
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }} role="status">
              {pendingMethod === "google" && <CircularProgress size={18} />}
              <Typography variant="body2" color="text.secondary">
                {pendingMethod === "google" ? "Google மூலம் உள்நுழைகிறது…" : "உள்நுழைகிறது…"}
              </Typography>
            </Stack>
          ) : googleWidth > 0 ? (
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => setError("Google மூலம் உள்நுழைய முடியவில்லை. மீண்டும் முயற்சிக்கவும்.")}
              text="continue_with"
              theme="outline"
              size="large"
              shape="rectangular"
              width={googleWidth}
            />
          ) : null}
        </Box>
      </Stack>

      <Typography variant="body2" sx={{ textAlign: "center", color: "text.secondary" }}>
        கணக்கு இல்லையா?{" "}
        <Link component={RouterLink} to="/register" state={location.state} underline="hover" sx={{ fontWeight: 700, color: "primary.main" }}>
          புதிய கணக்கு உருவாக்குக
        </Link>
      </Typography>
      <Box sx={{ textAlign: "center", "& .MuiStack-root": { my: 0, justifyContent: "center" }, "& a": { fontSize: 11 } }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: 11 }}>
          தொடரும் முன் விதிமுறைகளையும் தனியுரிமைக் கொள்கையையும் படிக்கவும்.
        </Typography>
        <PolicyLinks />
      </Box>
    </Stack>
  );
};

export default Login;
