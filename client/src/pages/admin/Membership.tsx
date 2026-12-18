import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import WorkspacePremiumOutlinedIcon from "@mui/icons-material/WorkspacePremiumOutlined";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import AutorenewOutlinedIcon from "@mui/icons-material/AutorenewOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import { surfaces } from "../../design-system/theme/surfaces";
import {
  cancelAdminMembership,
  createAdminSubscriptionPlan,
  deleteAdminSubscriptionPlan,
  getAdminEmailLogs,
  getAdminMembershipDashboard,
  getAdminMembershipDetail,
  getAdminMemberships,
  getAdminSubscriptionPayments,
  getAdminSubscriptionPlans,
  getAdminSubscriptionSettings,
  runAdminExpiryJob,
  sendAdminTestEmail,
  updateAdminSubscriptionPlan,
  updateAdminSubscriptionSettings,
  type AdminMembershipDashboardData,
  type DiscountScope,
  type DiscountType,
  type DurationUnit,
  type EmailLogRecord,
  type MembershipRecord,
  type SubscriptionPaymentRecord,
  type SubscriptionPlan,
  type SubscriptionSettingsData,
} from "../../services/membershipService";
import { getErrorMessage } from "../../utils/getErrorMessage";

const money = (v = 0) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(v);

const fmtDate = (v?: string) => {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const statusColor = (status: string): "success" | "warning" | "error" | "info" | "default" => {
  if (status === "active" || status === "paid" || status === "sent") return "success";
  if (status === "expired" || status === "pending" || status === "skipped") return "warning";
  if (status === "cancelled" || status === "failed") return "error";
  return "default";
};

interface PlanFormState {
  _id?: string;
  name: string;
  slug: string;
  description: string;
  price: string;
  durationValue: string;
  durationUnit: DurationUnit;
  discountType: DiscountType;
  discountValue: string;
  maxDiscountAmount: string;
  discountScope: DiscountScope;
  benefitsText: string;
  displayOrder: string;
  isActive: boolean;
}

const emptyPlanForm: PlanFormState = {
  name: "",
  slug: "",
  description: "",
  price: "149",
  durationValue: "1",
  durationUnit: "months",
  discountType: "percentage",
  discountValue: "10",
  maxDiscountAmount: "",
  discountScope: "all_books",
  benefitsText: "",
  displayOrder: "1",
  isActive: true,
};

const emailEventLabels: Array<[keyof SubscriptionSettingsData["emailSettings"]["enabledEvents"], string]> = [
  ["purchaseInitiated", "Purchase Initiated (Pending)"],
  ["paymentSuccess", "Payment Successful"],
  ["paymentFailed", "Payment Failed"],
  ["membershipActivated", "Membership Activated (Welcome)"],
  ["expiringSoon", "Expiring Soon Reminder (7/3/1 days)"],
  ["membershipExpired", "Membership Expired"],
  ["membershipRenewed", "Membership Renewed"],
  ["membershipCancelled", "Membership Cancelled"],
  ["paymentReceipt", "Payment Receipt"],
];

const AdminMembership = () => {
  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Dashboard & Members
  const [dashboard, setDashboard] = useState<AdminMembershipDashboardData | null>(null);
  const [memberships, setMemberships] = useState<MembershipRecord[]>([]);
  const [membersTotal, setMembersTotal] = useState(0);
  const [memberPage, setMemberPage] = useState(0);
  const [memberStatus, setMemberStatus] = useState("all");
  const [memberSearch, setMemberSearch] = useState("");
  const [expiringFilter, setExpiringFilter] = useState("");

  // Detail & Cancel dialogs
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailData, setDetailData] = useState<{
    membership: MembershipRecord;
    payments: SubscriptionPaymentRecord[];
    auditLogs: Array<{ _id: string; action: string; adminId?: { name: string }; createdAt: string; details?: Record<string, unknown> }>;
  } | null>(null);
  const [cancelTarget, setCancelTarget] = useState<MembershipRecord | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  // Plans
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [planDialogOpen, setPlanDialogOpen] = useState(false);
  const [planForm, setPlanForm] = useState<PlanFormState>(emptyPlanForm);
  const [deletePlanTarget, setDeletePlanTarget] = useState<SubscriptionPlan | null>(null);

  // Payments
  const [payments, setPayments] = useState<SubscriptionPaymentRecord[]>([]);
  const [paymentsTotal, setPaymentsTotal] = useState(0);
  const [paymentPage, setPaymentPage] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [paymentSearch, setPaymentSearch] = useState("");

  // Settings & Email Logs
  const [settings, setSettings] = useState<SubscriptionSettingsData | null>(null);
  const [emailLogs, setEmailLogs] = useState<EmailLogRecord[]>([]);
  const [emailLogsTotal, setEmailLogsTotal] = useState(0);
  const [emailLogsPage, setEmailLogsPage] = useState(0);
  const [testEmailAddress, setTestEmailAddress] = useState("");

  const loadOverviewAndMembers = async () => {
    const [dashData, listData] = await Promise.all([
      getAdminMembershipDashboard(),
      getAdminMemberships({
        status: memberStatus,
        search: memberSearch,
        expiringWithinDays: expiringFilter || undefined,
        page: memberPage + 1,
        limit: 10,
      }),
    ]);
    setDashboard(dashData);
    setMemberships(listData.memberships);
    setMembersTotal(listData.total);
  };

  const loadPlans = async () => {
    const data = await getAdminSubscriptionPlans();
    setPlans(data.plans);
  };

  const loadPayments = async () => {
    const data = await getAdminSubscriptionPayments({
      status: paymentStatus,
      search: paymentSearch,
      page: paymentPage + 1,
      limit: 10,
    });
    setPayments(data.payments);
    setPaymentsTotal(data.total);
  };

  const loadSettingsAndLogs = async () => {
    const [settingsData, logsData] = await Promise.all([
      getAdminSubscriptionSettings(),
      getAdminEmailLogs({ page: emailLogsPage + 1, limit: 10 }),
    ]);
    setSettings(settingsData.settings);
    setEmailLogs(logsData.logs);
    setEmailLogsTotal(logsData.total);
  };

  const loadAll = async () => {
    try {
      setLoading(true);
      setError("");
      await Promise.all([loadOverviewAndMembers(), loadPlans(), loadPayments(), loadSettingsAndLogs()]);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Unable to load membership management data"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        await Promise.all([loadOverviewAndMembers(), loadPlans(), loadPayments(), loadSettingsAndLogs()]);
      } catch (err: unknown) {
        if (active) setError(getErrorMessage(err, "Unable to load membership management data"));
      } finally {
        if (active) setLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (loading) return;
    let active = true;
    Promise.all([
      getAdminMembershipDashboard(),
      getAdminMemberships({
        status: memberStatus,
        search: memberSearch,
        expiringWithinDays: expiringFilter || undefined,
        page: memberPage + 1,
        limit: 10,
      }),
    ])
      .then(([dashData, listData]) => {
        if (!active) return;
        setDashboard(dashData);
        setMemberships(listData.memberships);
        setMembersTotal(listData.total);
      })
      .catch((e) => {
        if (active) setError(getErrorMessage(e, "Failed to filter members"));
      });
    return () => {
      active = false;
    };
  }, [loading, memberPage, memberStatus, memberSearch, expiringFilter]);

  useEffect(() => {
    if (loading) return;
    let active = true;
    getAdminSubscriptionPayments({
      status: paymentStatus,
      search: paymentSearch,
      page: paymentPage + 1,
      limit: 10,
    })
      .then((data) => {
        if (!active) return;
        setPayments(data.payments);
        setPaymentsTotal(data.total);
      })
      .catch((e) => {
        if (active) setError(getErrorMessage(e, "Failed to filter payments"));
      });
    return () => {
      active = false;
    };
  }, [loading, paymentPage, paymentStatus, paymentSearch]);

  useEffect(() => {
    if (loading) return;
    let active = true;
    Promise.all([
      getAdminSubscriptionSettings(),
      getAdminEmailLogs({ page: emailLogsPage + 1, limit: 10 }),
    ])
      .then(([settingsData, logsData]) => {
        if (!active) return;
        setSettings(settingsData.settings);
        setEmailLogs(logsData.logs);
        setEmailLogsTotal(logsData.total);
      })
      .catch((e) => {
        if (active) setError(getErrorMessage(e, "Failed to load email logs"));
      });
    return () => {
      active = false;
    };
  }, [loading, emailLogsPage]);

  const openMemberDetail = async (id: string) => {
    try {
      setError("");
      const data = await getAdminMembershipDetail(id);
      setDetailData(data);
      setDetailOpen(true);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Unable to load membership details"));
    }
  };

  const handleCancelMembership = async () => {
    if (!cancelTarget || actionBusy) return;
    try {
      setActionBusy(true);
      setError("");
      await cancelAdminMembership(cancelTarget._id, cancelReason);
      setCancelTarget(null);
      setCancelReason("");
      setNotice("Membership cancelled and audit log recorded.");
      await loadOverviewAndMembers();
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Unable to cancel membership"));
    } finally {
      setActionBusy(false);
    }
  };

  const openEditPlan = (plan?: SubscriptionPlan) => {
    if (!plan) {
      setPlanForm(emptyPlanForm);
    } else {
      setPlanForm({
        _id: plan._id,
        name: plan.name,
        slug: plan.slug,
        description: plan.description || "",
        price: String(plan.price),
        durationValue: String(plan.durationValue),
        durationUnit: plan.durationUnit,
        discountType: plan.discountType,
        discountValue: String(plan.discountValue),
        maxDiscountAmount: plan.maxDiscountAmount !== undefined ? String(plan.maxDiscountAmount) : "",
        discountScope: plan.discountScope,
        benefitsText: (plan.benefits || []).join("\n"),
        displayOrder: String(plan.displayOrder ?? 0),
        isActive: plan.isActive,
      });
    }
    setPlanDialogOpen(true);
  };

  const savePlan = async () => {
    if (actionBusy) return;
    try {
      setActionBusy(true);
      setError("");
      const payload: Partial<SubscriptionPlan> = {
        name: planForm.name.trim(),
        slug: planForm.slug.trim() || undefined,
        description: planForm.description.trim(),
        price: Number(planForm.price),
        durationValue: Number(planForm.durationValue),
        durationUnit: planForm.durationUnit,
        discountType: planForm.discountType,
        discountValue: Number(planForm.discountValue),
        maxDiscountAmount: planForm.maxDiscountAmount ? Number(planForm.maxDiscountAmount) : undefined,
        discountScope: planForm.discountScope,
        benefits: planForm.benefitsText
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        displayOrder: Number(planForm.displayOrder) || 0,
        isActive: planForm.isActive,
      };
      if (planForm._id) {
        await updateAdminSubscriptionPlan(planForm._id, payload);
        setNotice("Subscription plan updated.");
      } else {
        await createAdminSubscriptionPlan(payload);
        setNotice("Subscription plan created.");
      }
      setPlanDialogOpen(false);
      await loadPlans();
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Unable to save subscription plan"));
    } finally {
      setActionBusy(false);
    }
  };

  const confirmDeletePlan = async () => {
    if (!deletePlanTarget || actionBusy) return;
    try {
      setActionBusy(true);
      setError("");
      await deleteAdminSubscriptionPlan(deletePlanTarget._id);
      setDeletePlanTarget(null);
      setNotice("Subscription plan deleted.");
      await loadPlans();
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Unable to delete subscription plan"));
    } finally {
      setActionBusy(false);
    }
  };

  const saveSettings = async () => {
    if (!settings || actionBusy) return;
    try {
      setActionBusy(true);
      setError("");
      const updated = await updateAdminSubscriptionSettings(settings);
      setSettings(updated.settings);
      setNotice("Membership & email notification settings saved.");
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Unable to save settings"));
    } finally {
      setActionBusy(false);
    }
  };

  const handleTestEmail = async () => {
    if (!testEmailAddress.trim() || actionBusy) return;
    try {
      setActionBusy(true);
      setError("");
      const res = await sendAdminTestEmail(
        testEmailAddress.trim(),
        settings?.emailSettings?.defaultLanguage || "ta"
      );
      setNotice(res.message);
      await loadSettingsAndLogs();
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to send test email"));
    } finally {
      setActionBusy(false);
    }
  };

  const handleRunExpiryJob = async () => {
    if (actionBusy) return;
    try {
      setActionBusy(true);
      setError("");
      const result = await runAdminExpiryJob();
      setNotice(`Expiry check complete: ${result.expiredCount} expired, ${result.remindersSent} reminder(s) sent.`);
      await loadAll();
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to run expiry check"));
    } finally {
      setActionBusy(false);
    }
  };

  if (loading && !dashboard) {
    return (
      <Box sx={{ minHeight: 360, display: "grid", placeItems: "center" }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 2.5 }}
      >
        <Box>
          <Typography component="h1" sx={{ fontSize: { xs: 22, md: 26 }, fontWeight: 750 }}>
            Membership & Subscriptions
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage reader plans, active members, Razorpay payments, expiry reminders, and email alerts.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={<AutorenewOutlinedIcon />}
          disabled={actionBusy}
          onClick={() => void handleRunExpiryJob()}
        >
          Run Expiry & Reminder Sync
        </Button>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice("")}>
          {notice}
        </Alert>
      )}

      <Paper elevation={0} sx={{ border: `1px solid ${surfaces.border}`, borderRadius: 3, mb: 3 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
          <Tab label="Overview & Members" />
          <Tab label="Subscription Plans" />
          <Tab label="Payments" />
          <Tab label="Settings & Emails" />
        </Tabs>
      </Paper>

      {/* TAB 0: OVERVIEW & MEMBERS */}
      {tab === 0 && (
        <Stack spacing={3}>
          <Grid container spacing={2}>
            {[
              ["Total Members", String(dashboard?.stats.totalMembers ?? 0), "Unique subscribers"],
              ["Active Members", String(dashboard?.stats.activeMembers ?? 0), "Currently valid"],
              ["Expired Members", String(dashboard?.stats.expiredMembers ?? 0), "Reverted to general"],
              ["New (30 days)", String(dashboard?.stats.newSubscriptions ?? 0), "Recent signups"],
              ["Monthly Plan Rev.", money(dashboard?.stats.monthlyRevenue), "Paid monthly plans"],
              ["Annual Plan Rev.", money(dashboard?.stats.annualRevenue), "Paid annual plans"],
            ].map(([title, value, hint]) => (
              <Grid key={title} size={{ xs: 6, md: 4, lg: 2 }}>
                <Card elevation={0} sx={{ border: `1px solid ${surfaces.border}`, borderRadius: 2.5, height: "100%" }}>
                  <CardContent sx={{ p: 2 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      {title}
                    </Typography>
                    <Typography variant="h5" sx={{ fontWeight: 850, my: 0.5, color: "primary.dark" }}>
                      {value}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {hint}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>

          {/* Upcoming expirations alert */}
          {dashboard && dashboard.upcomingExpirations.length > 0 && (
            <Paper elevation={0} sx={{ p: 2.5, border: `1px solid ${surfaces.border}`, borderRadius: 3 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1.5 }}>
                Upcoming Expirations (Next 14 Days)
              </Typography>
              <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
                {dashboard.upcomingExpirations.map((m) => {
                  const u = typeof m.userId === "object" ? m.userId : null;
                  return (
                    <Chip
                      key={m._id}
                      label={`${u?.name || "Member"} • ${m.planSnapshot.name} (ends ${fmtDate(m.endDate)})`}
                      color="warning"
                      variant="outlined"
                      onClick={() => void openMemberDetail(m._id)}
                    />
                  );
                })}
              </Stack>
            </Paper>
          )}

          {/* Members table */}
          <Paper elevation={0} sx={{ border: `1px solid ${surfaces.border}`, borderRadius: 3, overflow: "hidden" }}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={1.5}
              sx={{ p: 2, borderBottom: `1px solid ${surfaces.border}` }}
            >
              <TextField
                size="small"
                label="Search member or plan"
                value={memberSearch}
                onChange={(e) => {
                  setMemberSearch(e.target.value);
                  setMemberPage(0);
                }}
                sx={{ minWidth: 220 }}
              />
              <FormControl size="small" sx={{ minWidth: 160 }}>
                <InputLabel>Status</InputLabel>
                <Select
                  label="Status"
                  value={memberStatus}
                  onChange={(e) => {
                    setMemberStatus(e.target.value);
                    setMemberPage(0);
                  }}
                >
                  <MenuItem value="all">All statuses</MenuItem>
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="expired">Expired</MenuItem>
                  <MenuItem value="pending">Pending</MenuItem>
                  <MenuItem value="cancelled">Cancelled</MenuItem>
                  <MenuItem value="failed">Failed</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel>Expiring window</InputLabel>
                <Select
                  label="Expiring window"
                  value={expiringFilter}
                  onChange={(e) => {
                    setExpiringFilter(e.target.value);
                    setMemberPage(0);
                  }}
                >
                  <MenuItem value="">All dates</MenuItem>
                  <MenuItem value="7">Expiring within 7 days</MenuItem>
                  <MenuItem value="30">Expiring within 30 days</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Customer</TableCell>
                    <TableCell>Plan</TableCell>
                    <TableCell>Validity</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {memberships.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                        <Typography color="text.secondary">No membership records found.</Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    memberships.map((m) => {
                      const u = typeof m.userId === "object" ? m.userId : null;
                      return (
                        <TableRow key={m._id} hover>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                              {u?.name || "—"}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {u?.email || "—"}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                              {m.planSnapshot.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {money(m.planSnapshot.price)} •{" "}
                              {m.planSnapshot.discountType === "percentage"
                                ? `${m.planSnapshot.discountValue}% off`
                                : `${money(m.planSnapshot.discountValue)} off`}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">
                              {fmtDate(m.startDate)} → {fmtDate(m.endDate)}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Chip size="small" label={m.status} color={statusColor(m.status)} />
                          </TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                              <Button
                                size="small"
                                startIcon={<VisibilityOutlinedIcon />}
                                onClick={() => void openMemberDetail(m._id)}
                              >
                                Details
                              </Button>
                              {m.status === "active" && (
                                <Button
                                  size="small"
                                  color="error"
                                  startIcon={<CancelOutlinedIcon />}
                                  onClick={() => {
                                    setCancelTarget(m);
                                    setCancelReason("");
                                  }}
                                >
                                  Cancel
                                </Button>
                              )}
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div"
              count={membersTotal}
              page={memberPage}
              onPageChange={(_, p) => setMemberPage(p)}
              rowsPerPage={10}
              rowsPerPageOptions={[10]}
            />
          </Paper>
        </Stack>
      )}

      {/* TAB 1: SUBSCRIPTION PLANS */}
      {tab === 1 && (
        <Stack spacing={2.5}>
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>
              Configured Subscription Plans
            </Typography>
            <Button variant="contained" startIcon={<AddOutlinedIcon />} onClick={() => openEditPlan()}>
              Add Plan
            </Button>
          </Stack>

          <Grid container spacing={2.5}>
            {plans.map((plan) => (
              <Grid key={plan._id} size={{ xs: 12, md: 6 }}>
                <Paper
                  elevation={0}
                  sx={{
                    p: 3,
                    borderRadius: 3,
                    border: `1px solid ${surfaces.border}`,
                    bgcolor: surfaces.card,
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start", mb: 1 }}>
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 800 }}>
                        {plan.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Slug: {plan.slug} • Order: {plan.displayOrder}
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      label={plan.isActive ? "Active" : "Inactive"}
                      color={plan.isActive ? "success" : "default"}
                    />
                  </Stack>

                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {plan.description || "No description"}
                  </Typography>

                  <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
                    <Chip icon={<WorkspacePremiumOutlinedIcon />} label={`${money(plan.price)} / ${plan.durationValue} ${plan.durationUnit}`} />
                    <Chip
                      label={
                        plan.discountType === "percentage"
                          ? `${plan.discountValue}% discount (${plan.discountScope})`
                          : `${money(plan.discountValue)} discount (${plan.discountScope})`
                      }
                      variant="outlined"
                    />
                  </Stack>

                  <Box sx={{ flex: 1, mb: 2 }}>
                    {(plan.benefits || []).map((b, i) => (
                      <Typography key={i} variant="body2" color="text.secondary">
                        • {b}
                      </Typography>
                    ))}
                  </Box>

                  <Divider sx={{ mb: 1.5 }} />
                  <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "center" }}>
                    <Typography variant="caption" color="text.secondary">
                      Referenced by {plan.referenceCount ?? 0} membership(s)
                    </Typography>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" startIcon={<EditOutlinedIcon />} onClick={() => openEditPlan(plan)}>
                        Edit
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        startIcon={<DeleteOutlineOutlinedIcon />}
                        disabled={(plan.referenceCount ?? 0) > 0}
                        onClick={() => setDeletePlanTarget(plan)}
                      >
                        Delete
                      </Button>
                    </Stack>
                  </Stack>
                </Paper>
              </Grid>
            ))}
          </Grid>
        </Stack>
      )}

      {/* TAB 2: PAYMENTS */}
      {tab === 2 && (
        <Paper elevation={0} sx={{ border: `1px solid ${surfaces.border}`, borderRadius: 3, overflow: "hidden" }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            sx={{ p: 2, borderBottom: `1px solid ${surfaces.border}` }}
          >
            <TextField
              size="small"
              label="Search Razorpay ID, name or email"
              value={paymentSearch}
              onChange={(e) => {
                setPaymentSearch(e.target.value);
                setPaymentPage(0);
              }}
              sx={{ minWidth: 260 }}
            />
            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Payment status</InputLabel>
              <Select
                label="Payment status"
                value={paymentStatus}
                onChange={(e) => {
                  setPaymentStatus(e.target.value);
                  setPaymentPage(0);
                }}
              >
                <MenuItem value="all">All</MenuItem>
                <MenuItem value="paid">Paid</MenuItem>
                <MenuItem value="pending">Pending</MenuItem>
                <MenuItem value="failed">Failed</MenuItem>
                <MenuItem value="refunded">Refunded</MenuItem>
              </Select>
            </FormControl>
          </Stack>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Member</TableCell>
                  <TableCell>Plan</TableCell>
                  <TableCell>Razorpay Order / Payment</TableCell>
                  <TableCell>Amount</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Date</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {payments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">No subscription payments found.</Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  payments.map((p) => {
                    const u = typeof p.userId === "object" ? p.userId : null;
                    const mem = typeof p.membershipId === "object" ? p.membershipId : null;
                    return (
                      <TableRow key={p._id} hover>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {u?.name || "—"}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {u?.email || "—"}
                          </Typography>
                        </TableCell>
                        <TableCell>{mem?.planSnapshot?.name || "—"}</TableCell>
                        <TableCell>
                          <Typography variant="caption" sx={{ display: "block" }}>
                            Order: {p.razorpayOrderId}
                          </Typography>
                          {p.razorpayPaymentId && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                              Pay: {p.razorpayPaymentId}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>{money(p.amount)}</TableCell>
                        <TableCell>
                          <Chip size="small" label={p.paymentStatus} color={statusColor(p.paymentStatus)} />
                        </TableCell>
                        <TableCell>{fmtDate(p.verifiedAt || p.createdAt)}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div"
            count={paymentsTotal}
            page={paymentPage}
            onPageChange={(_, p) => setPaymentPage(p)}
            rowsPerPage={10}
            rowsPerPageOptions={[10]}
          />
        </Paper>
      )}

      {/* TAB 3: SETTINGS & EMAILS */}
      {tab === 3 && settings && (
        <Stack spacing={3}>
          <Paper elevation={0} sx={{ p: 3, border: `1px solid ${surfaces.border}`, borderRadius: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 800, mb: 2 }}>
              Membership & Discount Configuration
            </Typography>
            <Stack spacing={2}>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={3}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={settings.membershipEnabled}
                      onChange={(e) => setSettings({ ...settings, membershipEnabled: e.target.checked })}
                    />
                  }
                  label="Enable Membership Program"
                />
                <FormControlLabel
                  control={
                    <Switch
                      checked={settings.allowCouponStacking}
                      onChange={(e) => setSettings({ ...settings, allowCouponStacking: e.target.checked })}
                    />
                  }
                  label="Allow stacking coupon + member discount"
                />
              </Stack>
              <TextField
                label="Membership Title"
                value={settings.membershipTitle}
                onChange={(e) => setSettings({ ...settings, membershipTitle: e.target.value })}
                fullWidth
              />
              <TextField
                label="Membership Description"
                value={settings.membershipDescription}
                onChange={(e) => setSettings({ ...settings, membershipDescription: e.target.value })}
                multiline
                rows={2}
                fullWidth
              />
              <TextField
                label="Membership Terms"
                value={settings.membershipTerms}
                onChange={(e) => setSettings({ ...settings, membershipTerms: e.target.value })}
                multiline
                rows={2}
                fullWidth
              />
            </Stack>

            <Divider sx={{ my: 3 }} />

            <Typography variant="h6" sx={{ fontWeight: 800, mb: 2 }}>
              Email Notification Settings
            </Typography>
            <Grid container spacing={2} sx={{ mb: 2 }}>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  label="Sender Name"
                  value={settings.emailSettings.senderName}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      emailSettings: { ...settings.emailSettings, senderName: e.target.value },
                    })
                  }
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  label="Sender Email (optional override)"
                  value={settings.emailSettings.senderEmail}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      emailSettings: { ...settings.emailSettings, senderEmail: e.target.value },
                    })
                  }
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <FormControl fullWidth>
                  <InputLabel>Default Email Language</InputLabel>
                  <Select
                    label="Default Email Language"
                    value={settings.emailSettings.defaultLanguage}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        emailSettings: {
                          ...settings.emailSettings,
                          defaultLanguage: e.target.value as "ta" | "en",
                        },
                      })
                    }
                  >
                    <MenuItem value="ta">தமிழ் (Tamil)</MenuItem>
                    <MenuItem value="en">English</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              Enabled Transactional Events
            </Typography>
            <Grid container spacing={1} sx={{ mb: 2.5 }}>
              {emailEventLabels.map(([key, label]) => (
                <Grid key={key} size={{ xs: 12, sm: 6, md: 4 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={settings.emailSettings.enabledEvents[key]}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            emailSettings: {
                              ...settings.emailSettings,
                              enabledEvents: {
                                ...settings.emailSettings.enabledEvents,
                                [key]: e.target.checked,
                              },
                            },
                          })
                        }
                      />
                    }
                    label={label}
                  />
                </Grid>
              ))}
            </Grid>

            <Divider sx={{ my: 2.5 }} />

            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
              Custom Email Subjects (Optional)
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
              Leave blank to use the default bilingual subject for each transactional event.
            </Typography>
            <Grid container spacing={2} sx={{ mb: 2 }}>
              {emailEventLabels.map(([key, label]) => (
                <Grid key={`subject-${key}`} size={{ xs: 12, md: 6 }}>
                  <TextField
                    fullWidth
                    size="small"
                    label={`${label} Subject`}
                    placeholder="Default subject"
                    value={settings.emailSettings.customSubjects?.[key] || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        emailSettings: {
                          ...settings.emailSettings,
                          customSubjects: {
                            ...(settings.emailSettings.customSubjects || {}),
                            [key]: e.target.value,
                          },
                        },
                      })
                    }
                  />
                </Grid>
              ))}
            </Grid>

            <Box sx={{ mt: 1 }}>
              <Button variant="contained" size="large" disabled={actionBusy} onClick={() => void saveSettings()}>
                Save All Settings
              </Button>
            </Box>

            <Divider sx={{ my: 3 }} />

            <Paper
              elevation={0}
              sx={{
                p: 2.25,
                borderRadius: 2.5,
                bgcolor: surfaces.subtle,
                border: `1px solid ${surfaces.border}`,
              }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5 }}>
                Test Email Delivery
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1.5 }}>
                Send a sample membership activation email using your current SMTP and language settings.
              </Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" } }}>
                <TextField
                  size="small"
                  type="email"
                  label="Test recipient email"
                  value={testEmailAddress}
                  onChange={(e) => setTestEmailAddress(e.target.value)}
                  sx={{ minWidth: { sm: 280 }, bgcolor: surfaces.card }}
                />
                <Button
                  variant="outlined"
                  startIcon={<SendOutlinedIcon />}
                  disabled={actionBusy || !testEmailAddress.trim()}
                  onClick={() => void handleTestEmail()}
                  sx={{ whiteSpace: "nowrap", flexShrink: 0, minHeight: 40, px: 2.25 }}
                >
                  Send Test Email
                </Button>
              </Stack>
            </Paper>
          </Paper>

          {/* Email delivery logs */}
          <Paper elevation={0} sx={{ border: `1px solid ${surfaces.border}`, borderRadius: 3, overflow: "hidden" }}>
            <Box sx={{ p: 2, borderBottom: `1px solid ${surfaces.border}` }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                Email Delivery Logs
              </Typography>
            </Box>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Recipient</TableCell>
                    <TableCell>Event</TableCell>
                    <TableCell>Language</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Details / Error</TableCell>
                    <TableCell>Timestamp</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {emailLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 3 }}>
                        <Typography color="text.secondary">No email logs recorded yet.</Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    emailLogs.map((log) => (
                      <TableRow key={log._id} hover>
                        <TableCell>{log.recipientEmail}</TableCell>
                        <TableCell>{log.eventType}</TableCell>
                        <TableCell>{log.language.toUpperCase()}</TableCell>
                        <TableCell>
                          <Chip size="small" label={log.status} color={statusColor(log.status)} />
                        </TableCell>
                        <TableCell>
                          <Typography variant="caption" color="text.secondary">
                            {log.errorMessage || log.subject}
                          </Typography>
                        </TableCell>
                        <TableCell>{fmtDate(log.sentAt || log.createdAt)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div"
              count={emailLogsTotal}
              page={emailLogsPage}
              onPageChange={(_, p) => setEmailLogsPage(p)}
              rowsPerPage={10}
              rowsPerPageOptions={[10]}
            />
          </Paper>
        </Stack>
      )}

      {/* PLAN CREATE / EDIT DIALOG */}
      <Dialog open={planDialogOpen} onClose={() => setPlanDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{planForm._id ? "Edit Subscription Plan" : "Create Subscription Plan"}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <TextField
              label="Plan Name"
              required
              value={planForm.name}
              onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
            />
            <TextField
              label="Slug (optional, auto-generated if empty)"
              value={planForm.slug}
              onChange={(e) => setPlanForm({ ...planForm, slug: e.target.value })}
            />
            <TextField
              label="Description"
              multiline
              rows={2}
              value={planForm.description}
              onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
            />
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="Price (INR)"
                  type="number"
                  required
                  value={planForm.price}
                  onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField
                  label="Duration"
                  type="number"
                  required
                  value={planForm.durationValue}
                  onChange={(e) => setPlanForm({ ...planForm, durationValue: e.target.value })}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <FormControl fullWidth>
                  <InputLabel>Unit</InputLabel>
                  <Select
                    label="Unit"
                    value={planForm.durationUnit}
                    onChange={(e) => setPlanForm({ ...planForm, durationUnit: e.target.value as DurationUnit })}
                  >
                    <MenuItem value="days">Days</MenuItem>
                    <MenuItem value="months">Months</MenuItem>
                    <MenuItem value="years">Years</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>

            <Grid container spacing={2}>
              <Grid size={{ xs: 6, sm: 4 }}>
                <FormControl fullWidth>
                  <InputLabel>Discount Type</InputLabel>
                  <Select
                    label="Discount Type"
                    value={planForm.discountType}
                    onChange={(e) => setPlanForm({ ...planForm, discountType: e.target.value as DiscountType })}
                  >
                    <MenuItem value="percentage">Percentage (%)</MenuItem>
                    <MenuItem value="fixed">Fixed (₹)</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField
                  label="Discount Value"
                  type="number"
                  required
                  value={planForm.discountValue}
                  onChange={(e) => setPlanForm({ ...planForm, discountValue: e.target.value })}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="Max Discount ₹ (opt)"
                  type="number"
                  value={planForm.maxDiscountAmount}
                  onChange={(e) => setPlanForm({ ...planForm, maxDiscountAmount: e.target.value })}
                  fullWidth
                />
              </Grid>
            </Grid>

            <Grid container spacing={2}>
              <Grid size={{ xs: 8 }}>
                <FormControl fullWidth>
                  <InputLabel>Discount Scope</InputLabel>
                  <Select
                    label="Discount Scope"
                    value={planForm.discountScope}
                    onChange={(e) => setPlanForm({ ...planForm, discountScope: e.target.value as DiscountScope })}
                  >
                    <MenuItem value="all_books">All Books</MenuItem>
                    <MenuItem value="selected_books">Selected Books</MenuItem>
                    <MenuItem value="selected_categories">Selected Categories</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 4 }}>
                <TextField
                  label="Display Order"
                  type="number"
                  value={planForm.displayOrder}
                  onChange={(e) => setPlanForm({ ...planForm, displayOrder: e.target.value })}
                  fullWidth
                />
              </Grid>
            </Grid>

            <TextField
              label="Benefits (one per line)"
              multiline
              rows={3}
              value={planForm.benefitsText}
              onChange={(e) => setPlanForm({ ...planForm, benefitsText: e.target.value })}
            />
            <FormControlLabel
              control={
                <Switch
                  checked={planForm.isActive}
                  onChange={(e) => setPlanForm({ ...planForm, isActive: e.target.checked })}
                />
              }
              label="Plan is active and visible to customers"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPlanDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={actionBusy} onClick={() => void savePlan()}>
            Save Plan
          </Button>
        </DialogActions>
      </Dialog>

      {/* MEMBER DETAIL DIALOG */}
      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Membership Details</DialogTitle>
        <DialogContent dividers>
          {detailData && (
            <Stack spacing={2}>
              <Box>
                <Typography variant="subtitle2" color="text.secondary">
                  Member
                </Typography>
                <Typography sx={{ fontWeight: 700 }}>
                  {typeof detailData.membership.userId === "object" ? detailData.membership.userId.name : "—"} (
                  {typeof detailData.membership.userId === "object" ? detailData.membership.userId.email : "—"})
                </Typography>
              </Box>
              <Box>
                <Typography variant="subtitle2" color="text.secondary">
                  Plan & Status
                </Typography>
                <Typography>
                  {detailData.membership.planSnapshot.name} — <strong>{detailData.membership.status}</strong>
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Validity: {fmtDate(detailData.membership.startDate)} to {fmtDate(detailData.membership.endDate)}
                </Typography>
              </Box>
              <Divider />
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                  Payment Verification History
                </Typography>
                {detailData.payments.map((p) => (
                  <Typography key={p._id} variant="body2">
                    • {money(p.amount)} ({p.paymentStatus}) — Order: {p.razorpayOrderId}
                    {p.razorpayPaymentId ? ` / Pay: ${p.razorpayPaymentId}` : ""}
                  </Typography>
                ))}
              </Box>
              {detailData.auditLogs.length > 0 && (
                <Box>
                  <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                    Admin Audit Logs
                  </Typography>
                  {detailData.auditLogs.map((log) => (
                    <Typography key={log._id} variant="caption" color="text.secondary" sx={{ display: "block" }}>
                      • {log.action} by {log.adminId?.name || "Admin"} on {fmtDate(log.createdAt)}
                    </Typography>
                  ))}
                </Box>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* CANCEL MEMBERSHIP CONFIRMATION DIALOG */}
      <Dialog open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Cancel Membership</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Are you sure you want to manually cancel this membership? The customer will immediately revert to General Account pricing.
          </Typography>
          <TextField
            label="Cancellation reason (optional)"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            fullWidth
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancelTarget(null)}>Keep Active</Button>
          <Button color="error" variant="contained" disabled={actionBusy} onClick={() => void handleCancelMembership()}>
            Confirm Cancellation
          </Button>
        </DialogActions>
      </Dialog>

      {/* DELETE PLAN CONFIRMATION DIALOG */}
      <Dialog open={Boolean(deletePlanTarget)} onClose={() => setDeletePlanTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete Subscription Plan</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Delete "{deletePlanTarget?.name}" permanently? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeletePlanTarget(null)}>Cancel</Button>
          <Button color="error" variant="contained" disabled={actionBusy} onClick={() => void confirmDeletePlan()}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default AdminMembership;
