import { useEffect, useRef, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Divider,
  Grid,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import WorkspacePremiumOutlinedIcon from "@mui/icons-material/WorkspacePremiumOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import AutorenewOutlinedIcon from "@mui/icons-material/AutorenewOutlined";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import SecurityOutlinedIcon from "@mui/icons-material/SecurityOutlined";
import type { AppDispatch, RootState } from "../../store/store";
import { fetchCurrentUser } from "../../store/slices/authSlice";
import { surfaces } from "../../design-system/theme/surfaces";
import PageTitle from "../../components/PageTitle";
import {
  createMembershipCheckout,
  getMyMembership,
  getPublicMembershipPlans,
  verifyMembershipPayment,
  type MembershipRecord,
  type SubscriptionPlan,
  type SubscriptionSettingsData,
} from "../../services/membershipService";
import { getErrorMessage } from "../../utils/getErrorMessage";

const loadRazorpay = async (): Promise<boolean> => {
  if (window.Razorpay) return true;
  return new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

const formatDate = (value?: string) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("ta-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const durationText = (value: number, unit: "days" | "months" | "years") => {
  if (unit === "days") return `${value} நாட்கள்`;
  if (unit === "months") return `${value} ${value === 1 ? "மாதம்" : "மாதங்கள்"}`;
  return `${value} ${value === 1 ? "ஆண்டு" : "ஆண்டுகள்"}`;
};

const scopeText = (scope: SubscriptionPlan["discountScope"]) => {
  if (scope === "selected_books") return "தேர்ந்தெடுக்கப்பட்ட நூல்கள்";
  if (scope === "selected_categories") return "தேர்ந்தெடுக்கப்பட்ட வகைகள்";
  return "அனைத்து நூல்களுக்கும்";
};

const Membership = () => {
  const user = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();

  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [settings, setSettings] = useState<Partial<SubscriptionSettingsData>>({});
  const [activeMembership, setActiveMembership] = useState<MembershipRecord | null>(null);
  const [latestMembership, setLatestMembership] = useState<MembershipRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [processingPlanId, setProcessingPlanId] = useState("");
  const [paymentState, setPaymentState] = useState<"idle" | "pending" | "success" | "failed">("idle");
  const [activatedMembership, setActivatedMembership] = useState<MembershipRecord | null>(null);
  const [paymentRef, setPaymentRef] = useState("");
  const [error, setError] = useState("");
  const busy = useRef(false);

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");
      const publicData = await getPublicMembershipPlans();
      setPlans(publicData.plans || []);
      setSettings(publicData.settings || {});

      if (user) {
        const myData = await getMyMembership();
        setActiveMembership(myData.activeMembership);
        setLatestMembership(myData.latestMembership);
      } else {
        setActiveMembership(null);
        setLatestMembership(null);
      }
    } catch (loadErr: unknown) {
      setError(getErrorMessage(loadErr, "சந்தா விவரங்களை ஏற்ற முடியவில்லை"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const publicData = await getPublicMembershipPlans();
        if (!active) return;
        setPlans(publicData.plans || []);
        setSettings(publicData.settings || {});

        if (user) {
          const myData = await getMyMembership();
          if (!active) return;
          setActiveMembership(myData.activeMembership);
          setLatestMembership(myData.latestMembership);
        } else {
          setActiveMembership(null);
          setLatestMembership(null);
        }
      } catch (loadErr: unknown) {
        if (active) setError(getErrorMessage(loadErr, "சந்தா விவரங்களை ஏற்ற முடியவில்லை"));
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleSubscribe = async (plan: SubscriptionPlan) => {
    if (!user) {
      navigate("/login", { state: { from: "/membership" } });
      return;
    }
    if (busy.current) return;
    busy.current = true;
    setProcessingPlanId(plan._id);
    setError("");
    setPaymentState("pending");

    try {
      const sdkLoaded = await loadRazorpay();
      if (!sdkLoaded || !window.Razorpay) {
        throw new Error("Razorpay கட்டணச் சேவையை ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.");
      }

      const checkout = await createMembershipCheckout(plan._id);
      const rzp = new window.Razorpay({
        key: checkout.razorpay.key,
        amount: checkout.razorpay.amount,
        currency: checkout.razorpay.currency,
        name: "தூறல் பதிப்பகம் | Thooral Pathippagam",
        description: `${plan.name} — Reader Membership`,
        order_id: checkout.razorpay.orderId,
        prefill: {
          name: user.name,
          email: user.email,
          contact: user.phone,
        },
        theme: { color: "#172554" },
        modal: {
          ondismiss: () => {
            busy.current = false;
            setProcessingPlanId("");
            setPaymentState("idle");
          },
        },
        handler: async (response) => {
          try {
            const verified = await verifyMembershipPayment(response);
            setActivatedMembership(verified.membership);
            setPaymentRef(response.razorpay_payment_id);
            setPaymentState("success");
            await Promise.all([dispatch(fetchCurrentUser()), loadData()]);
          } catch (verifyErr: unknown) {
            setPaymentState("failed");
            setError(getErrorMessage(verifyErr, "சந்தா கட்டண உறுதிப்படுத்தல் தோல்வியடைந்தது"));
          } finally {
            busy.current = false;
            setProcessingPlanId("");
          }
        },
      });

      rzp.on("payment.failed", (failedEvent) => {
        busy.current = false;
        setProcessingPlanId("");
        setPaymentState("failed");
        setError(failedEvent.error?.description || "கட்டணம் தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்.");
      });

      rzp.open();
    } catch (checkoutErr: unknown) {
      busy.current = false;
      setProcessingPlanId("");
      setPaymentState("failed");
      setError(getErrorMessage(checkoutErr, "சந்தா கட்டணத்தைத் தொடங்க முடியவில்லை"));
    }
  };

  const membershipEnabled = settings.membershipEnabled !== false;

  return (
    <Box sx={{ pb: { xs: 7, md: 10 } }}>
      {/* Editorial Hero */}
      <Box
        sx={{
          background: "linear-gradient(135deg, #172554 0%, #1E3A8A 65%, #243E7A 100%)",
          color: "white",
          py: { xs: 5, md: 8 },
          borderBottom: "4px solid #C99935",
        }}
      >
        <Container maxWidth="lg">
          <Stack spacing={2} sx={{ maxWidth: 960 }}>
            <Chip
              icon={<WorkspacePremiumOutlinedIcon sx={{ color: "#172554 !important" }} />}
              label="தூறல் வாசகர் சந்தா (Reader Membership)"
              sx={{
                alignSelf: "flex-start",
                bgcolor: "#E6A84A",
                color: "#172554",
                fontWeight: 800,
                fontSize: 12.5,
              }}
            />
            <PageTitle sx={{ color: "#FFFFFF", fontSize: { xs: 24, sm: 30, md: 36 }, fontWeight: 850, lineHeight: 1.35, mb: 0 }}>
              {settings.membershipTitle || "தூறல் வாசகர் சந்தா"}
            </PageTitle>
            <Typography sx={{ color: "rgba(255,255,255,0.88)", fontSize: { xs: 15, md: 17 }, lineHeight: 1.7 }}>
              {settings.membershipDescription ||
                "தமிழ் இலக்கிய வாசகர்களுக்கான பிரத்யேக சந்தாத் திட்டங்கள் — சிறப்புத் தள்ளுபடிகள் மற்றும் வாசகர் சலுகைகள்."}
            </Typography>
            <Stack direction="row" useFlexGap spacing={2} sx={{ pt: 1, flexWrap: "wrap" }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <LocalOfferOutlinedIcon sx={{ fontSize: 18, color: "#E6A84A" }} />
                <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.9)" }}>
                  உறுப்பினர் சிறப்புத் தள்ளுபடி
                </Typography>
              </Stack>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <SecurityOutlinedIcon sx={{ fontSize: 18, color: "#E6A84A" }} />
                <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.9)" }}>
                  பாதுகாப்பான Razorpay கட்டணம்
                </Typography>
              </Stack>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <AutorenewOutlinedIcon sx={{ fontSize: 18, color: "#E6A84A" }} />
                <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.9)" }}>
                  எப்போது வேண்டுமானாலும் புதுப்பிக்கலாம்
                </Typography>
              </Stack>
            </Stack>
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ mt: { xs: 4, md: 6 } }}>
        {loading ? (
          <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
            <CircularProgress />
          </Box>
        ) : (
          <Stack spacing={4}>
            {error && (
              <Alert severity="error" onClose={() => setError("")}>
                {error}
              </Alert>
            )}

            {paymentState === "pending" && (
              <Alert severity="info">
                கட்டணச் செயல்முறை நிலுவையில் உள்ளது. Razorpay சாளரத்தில் கட்டணத்தை நிறைவு செய்யவும்.
              </Alert>
            )}

            {paymentState === "success" && activatedMembership && (
              <Paper
                elevation={0}
                sx={{
                  p: { xs: 3, md: 4 },
                  borderRadius: 3,
                  border: "2px solid #16A34A",
                  bgcolor: "#F0FDF4",
                }}
              >
                <Stack spacing={2}>
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                    <CheckCircleOutlinedIcon color="success" sx={{ fontSize: 32 }} />
                    <Box>
                      <Typography variant="h5" sx={{ fontWeight: 800, color: "#14532D" }}>
                        சந்தா வெற்றிகரமாகச் செயல்படுத்தப்பட்டது!
                      </Typography>
                      <Typography variant="body2" sx={{ color: "#166534" }}>
                        {activatedMembership.planSnapshot.name} • பரிவர்த்தனை எண்: {paymentRef}
                      </Typography>
                    </Box>
                  </Stack>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                    <Typography variant="body2">
                      <strong>தொடங்கும் தேதி:</strong> {formatDate(activatedMembership.startDate)}
                    </Typography>
                    <Typography variant="body2">
                      <strong>காலாவதி தேதி:</strong> {formatDate(activatedMembership.endDate)}
                    </Typography>
                  </Stack>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                    <Button component={RouterLink} to="/books" variant="contained">
                      தள்ளுபடியுடன் நூல்களை வாங்க
                    </Button>
                    <Button component={RouterLink} to="/profile" variant="outlined">
                      சுயவிவரத்தில் பார்க்க
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            )}

            {/* Current Customer Account / Membership Status */}
            {user && (
              <Paper
                elevation={0}
                sx={{
                  p: { xs: 2.5, md: 3.5 },
                  borderRadius: 3,
                  bgcolor: surfaces.card,
                  border: `1px solid ${surfaces.border}`,
                  boxShadow: surfaces.shadow,
                }}
              >
                {activeMembership ? (
                  <Stack
                    direction={{ xs: "column", md: "row" }}
                    spacing={2.5}
                    sx={{ justifyContent: "space-between", alignItems: { md: "center" } }}
                  >
                    <Stack spacing={1}>
                      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                        <Chip
                          icon={<WorkspacePremiumOutlinedIcon />}
                          label="சந்தா உறுப்பினர்"
                          color="success"
                          sx={{ fontWeight: 800 }}
                        />
                        <Chip label="செயலில் உள்ளது (Active)" size="small" variant="outlined" color="success" />
                      </Stack>
                      <Typography variant="h6" sx={{ fontWeight: 800, color: "primary.dark" }}>
                        {activeMembership.planSnapshot.name}
                      </Typography>
                      <Stack direction={{ xs: "column", sm: "row" }} spacing={{ xs: 0.75, sm: 3 }}>
                        <Typography variant="body2" color="text.secondary">
                          <CalendarTodayOutlinedIcon sx={{ fontSize: 14, mr: 0.75, verticalAlign: "text-bottom" }} />
                          தொடக்கம்: <strong>{formatDate(activeMembership.startDate)}</strong>
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          <CalendarTodayOutlinedIcon sx={{ fontSize: 14, mr: 0.75, verticalAlign: "text-bottom" }} />
                          காலாவதி: <strong>{formatDate(activeMembership.endDate)}</strong>
                        </Typography>
                      </Stack>
                    </Stack>
                    <Button
                      variant="outlined"
                      startIcon={<AutorenewOutlinedIcon />}
                      onClick={() => document.getElementById("membership-plans")?.scrollIntoView({ behavior: "smooth" })}
                    >
                      சந்தாவை நீட்டிக்க / புதுப்பிக்க
                    </Button>
                  </Stack>
                ) : latestMembership && latestMembership.status === "expired" ? (
                  <Stack
                    direction={{ xs: "column", md: "row" }}
                    spacing={2}
                    sx={{ justifyContent: "space-between", alignItems: { md: "center" } }}
                  >
                    <Box>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
                        <Chip label="காலாவதியானது (Expired)" color="warning" size="small" sx={{ fontWeight: 700 }} />
                        <Chip label="பொதுக் கணக்கு (General Account)" size="small" variant="outlined" />
                      </Stack>
                      <Typography variant="h6" sx={{ fontWeight: 750 }}>
                        உங்கள் {latestMembership.planSnapshot.name} {formatDate(latestMembership.endDate)} அன்று காலாவதியானது
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        தற்போது வழக்கமான நூல் விலை (Regular Pricing) பொருந்தும். உறுப்பினர் சலுகைகளைப் பெற கீழே உள்ள திட்டத்தைத் தேர்ந்தெடுத்துப் புதுப்பிக்கவும்.
                      </Typography>
                    </Box>
                    <Button
                      variant="contained"
                      startIcon={<AutorenewOutlinedIcon />}
                      onClick={() => document.getElementById("membership-plans")?.scrollIntoView({ behavior: "smooth" })}
                    >
                      இப்போது புதுப்பிக்க
                    </Button>
                  </Stack>
                ) : (
                  <Stack
                    direction={{ xs: "column", md: "row" }}
                    spacing={2}
                    sx={{ justifyContent: "space-between", alignItems: { md: "center" } }}
                  >
                    <Box>
                      <Chip
                        label="பொதுக் கணக்கு (General Account)"
                        size="small"
                        sx={{ mb: 1, bgcolor: surfaces.accent, color: "primary.main", fontWeight: 700 }}
                      />
                      <Typography variant="h6" sx={{ fontWeight: 750 }}>
                        சந்தா உறுப்பினராக மேம்படுத்துங்கள்
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        தற்போது உங்கள் கணக்கு பொதுக் கணக்காக உள்ளது. மாதாந்திர அல்லது ஆண்டுச் சந்தாவில் இணைந்து அனைத்து நூல்களிலும் சிறப்புத் தள்ளுபடி பெறுங்கள்.
                      </Typography>
                    </Box>
                    <Button
                      variant="contained"
                      onClick={() => document.getElementById("membership-plans")?.scrollIntoView({ behavior: "smooth" })}
                    >
                      திட்டங்களைப் பார்க்க
                    </Button>
                  </Stack>
                )}
              </Paper>
            )}

            {/* Plans Section */}
            {!membershipEnabled ? (
              <Alert severity="info">
                புதிய சந்தா பதிவுகள் தற்போது தற்காலிகமாக நிறுத்தப்பட்டுள்ளன.
              </Alert>
            ) : plans.length === 0 ? (
              <Alert severity="info">தற்போது சந்தா திட்டங்கள் எதுவும் இல்லை.</Alert>
            ) : (
              <Box id="membership-plans">
                <Typography component="h2" variant="h5" sx={{ fontWeight: 800, mb: 0.75, color: "primary.dark" }}>
                  கிடைக்கும் சந்தா திட்டங்கள்
                </Typography>
                <Typography color="text.secondary" sx={{ mb: 3 }}>
                  உங்களுக்கு ஏற்ற சந்தாத் திட்டத்தைத் தேர்ந்தெடுத்து உடனடியாக உறுப்பினராகுங்கள்.
                </Typography>

                <Grid container spacing={2} sx={{ mb: 4 }}>
                  {[
                    [
                      <LocalOfferOutlinedIcon key="offer" />,
                      "பிரத்யேக நூல் தள்ளுபடி",
                      "செயலில் உள்ள சந்தா உறுப்பினர்களுக்கு தகுதியான நூல்களில் உடனடித் தள்ளுபடி.",
                    ],
                    [
                      <WorkspacePremiumOutlinedIcon key="prem" />,
                      "முன்னுரிமை வெளியீடுகள்",
                      "புதிய தமிழ் இலக்கியப் பதிப்புகள் மற்றும் சிறப்புத் தொகுப்புகள் பற்றிய உடனடித் தகவல்.",
                    ],
                    [
                      <SecurityOutlinedIcon key="sec" />,
                      "வெளிப்படையான சந்தா கண்காணிப்பு",
                      "காலாவதி நினைவூட்டல்கள், கட்டண ரசீதுகள் மற்றும் எளிய புதுப்பித்தல் வசதி.",
                    ],
                  ].map(([icon, title, desc], idx) => (
                    <Grid key={idx} size={{ xs: 12, md: 4 }}>
                      <Paper
                        elevation={0}
                        sx={{
                          p: 2.25,
                          height: "100%",
                          borderRadius: 3,
                          bgcolor: surfaces.card,
                          border: `1px solid ${surfaces.border}`,
                        }}
                      >
                        <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}>
                          <Box
                            sx={{
                              width: 40,
                              height: 40,
                              borderRadius: 2,
                              bgcolor: "rgba(230,168,74,0.16)",
                              color: "#82520C",
                              display: "grid",
                              placeItems: "center",
                              flexShrink: 0,
                            }}
                          >
                            {icon}
                          </Box>
                          <Box>
                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "primary.dark", mb: 0.4 }}>
                              {title}
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6, fontSize: 13 }}>
                              {desc}
                            </Typography>
                          </Box>
                        </Stack>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>

                <Grid container spacing={3} sx={{ alignItems: "stretch" }}>
                  {plans.map((plan) => {
                    const isCurrentPlan = activeMembership?.subscriptionPlanId === plan._id;
                    const isAnnual =
                      plan.durationUnit === "years" ||
                      (plan.durationUnit === "months" && plan.durationValue >= 12);

                    return (
                      <Grid key={plan._id} size={{ xs: 12, md: 6 }}>
                        <Card
                          elevation={0}
                          sx={{
                            height: "100%",
                            display: "flex",
                            flexDirection: "column",
                            borderRadius: 3.5,
                            background: isAnnual
                              ? "linear-gradient(180deg, #FFFCF4 0%, #FFFFFF 45%)"
                              : surfaces.card,
                            border: isAnnual ? "2px solid #C99935" : `1px solid ${surfaces.border}`,
                            boxShadow: isAnnual
                              ? "0 12px 32px rgba(23,37,84,0.08)"
                              : surfaces.shadow,
                          }}
                        >
                          <CardContent sx={{ p: { xs: 3, md: 4 }, flex: 1, display: "flex", flexDirection: "column" }}>
                            <Box sx={{ minHeight: 28, mb: 1.25, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
                              <Chip
                                label={isAnnual ? "சிறந்த மதிப்பு • Best Value" : "நெகிழ்வான திட்டம்"}
                                size="small"
                                sx={{
                                  bgcolor: isAnnual ? "#FEF3C7" : surfaces.subtle,
                                  color: isAnnual ? "#82520C" : "text.secondary",
                                  fontWeight: 800,
                                  fontSize: 12,
                                }}
                              />
                              {isCurrentPlan && (
                                <Chip label="தற்போதைய திட்டம்" size="small" color="success" sx={{ fontWeight: 700 }} />
                              )}
                            </Box>

                            <Typography component="h3" variant="h6" sx={{ fontWeight: 850, color: "primary.dark", mb: 1, lineHeight: 1.4 }}>
                              {plan.name}
                            </Typography>

                            <Typography
                              variant="body2"
                              color="text.secondary"
                              sx={{ mb: 2.5, lineHeight: 1.7, minHeight: { md: 48 } }}
                            >
                              {plan.description || "தூறல் வாசகர் சந்தா சலுகைகள்."}
                            </Typography>

                            <Stack direction="row" spacing={1} sx={{ alignItems: "baseline", mb: 2 }}>
                              <Typography sx={{ fontSize: 36, fontWeight: 900, color: "primary.dark", letterSpacing: "-0.02em" }}>
                                ₹{plan.price.toLocaleString("en-IN")}
                              </Typography>
                              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
                                / {durationText(plan.durationValue, plan.durationUnit)}
                              </Typography>
                            </Stack>

                            <Paper
                              elevation={0}
                              sx={{
                                p: 1.5,
                                mb: 2.5,
                                borderRadius: 2,
                                bgcolor: isAnnual ? "#FEF9EB" : surfaces.subtle,
                                border: `1px solid ${isAnnual ? "#F1D48A" : surfaces.border}`,
                                display: "flex",
                                alignItems: "center",
                                gap: 1,
                              }}
                            >
                              <LocalOfferOutlinedIcon sx={{ fontSize: 18, color: "#82520C", flexShrink: 0 }} />
                              <Typography variant="body2" sx={{ fontWeight: 750, color: "#82520C" }}>
                                {plan.discountType === "percentage"
                                  ? `${plan.discountValue}% சிறப்புத் தள்ளுபடி`
                                  : `₹${plan.discountValue} நேரடித் தள்ளுபடி`}{" "}
                                ({scopeText(plan.discountScope)})
                              </Typography>
                            </Paper>

                            <Divider sx={{ mb: 2 }} />

                            <Stack spacing={1.25} sx={{ mb: 3, flex: 1 }}>
                              {plan.benefits.map((benefit, idx) => (
                                <Stack key={idx} direction="row" spacing={1.25} sx={{ alignItems: "flex-start" }}>
                                  <CheckCircleOutlinedIcon sx={{ fontSize: 18, color: "success.main", mt: 0.25 }} />
                                  <Typography variant="body2" sx={{ lineHeight: 1.6 }}>
                                    {benefit}
                                  </Typography>
                                </Stack>
                              ))}
                            </Stack>

                            <Button
                              variant={isAnnual ? "contained" : "outlined"}
                              size="large"
                              fullWidth
                              disabled={Boolean(processingPlanId)}
                              onClick={() => void handleSubscribe(plan)}
                              sx={{ minHeight: 46, fontWeight: 800 }}
                            >
                              {processingPlanId === plan._id
                                ? "கட்டணம் தயாராகிறது…"
                                : activeMembership
                                  ? isCurrentPlan
                                    ? "இந்தத் திட்டத்தை நீட்டிக்க"
                                    : "இந்தத் திட்டத்திற்கு மாற / புதுப்பிக்க"
                                  : "சந்தாவில் இணையுங்கள்"}
                            </Button>
                          </CardContent>
                        </Card>
                      </Grid>
                    );
                  })}
                </Grid>
              </Box>
            )}

            {/* Membership Terms */}
            {settings.membershipTerms && (
              <Paper
                elevation={0}
                sx={{
                  p: 2.5,
                  borderRadius: 2.5,
                  bgcolor: surfaces.subtle,
                  border: `1px solid ${surfaces.border}`,
                }}
              >
                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5 }}>
                  சந்தா விதிமுறைகள்
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
                  {settings.membershipTerms}
                </Typography>
              </Paper>
            )}
          </Stack>
        )}
      </Container>
    </Box>
  );
};

export default Membership;
