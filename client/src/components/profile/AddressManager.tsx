import { useEffect, useState } from "react";
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Grid, IconButton, Paper, Stack, TextField, Tooltip, Typography } from "@mui/material";
import AddLocationAltOutlinedIcon from "@mui/icons-material/AddLocationAltOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import StarOutlineOutlinedIcon from "@mui/icons-material/StarOutlineOutlined";
import { createAddress, deleteAddress, getAddresses, setDefaultAddress, updateAddress, type Address, type AddressInput } from "../../services/addressService";
import { getErrorMessage } from "../../utils/getErrorMessage";

const empty: AddressInput = { fullName: "", phone: "", addressLine1: "", addressLine2: "", city: "", state: "", postalCode: "", country: "India", isDefault: false };
const fields: [keyof AddressInput, string][] = [["fullName", "முழுப் பெயர்"], ["phone", "10 இலக்க தொலைபேசி எண்"], ["addressLine1", "முகவரி வரி 1"], ["addressLine2", "முகவரி வரி 2 (விருப்பம்)"], ["city", "நகரம்"], ["state", "மாநிலம்"], ["postalCode", "6 இலக்க அஞ்சல் குறியீடு"], ["country", "நாடு"]];

const AddressManager = () => {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [form, setForm] = useState<AddressInput>(empty);
  const [editing, setEditing] = useState<Address | null>(null);
  const [deleting, setDeleting] = useState<Address | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = async () => setAddresses(await getAddresses());
  useEffect(() => {
    getAddresses()
      .then(setAddresses)
      .catch((e: unknown) => setError(getErrorMessage(e, "முகவரிகளை ஏற்ற முடியவில்லை")))
      .finally(() => setLoading(false));
  }, []);

  const startNew = () => {
    setEditing(null);
    setError("");
    setForm({ ...empty, isDefault: addresses.length === 0 });
    setOpen(true);
  };

  const startEdit = (address: Address) => {
    setEditing(address);
    setError("");
    setForm({
      fullName: address.fullName,
      phone: address.phone,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2 || "",
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
      isDefault: address.isDefault,
    });
    setOpen(true);
  };

  const save = async () => {
    if (!form.fullName.trim() || !form.addressLine1.trim() || !form.city.trim() || !form.state.trim()) {
      setError("அனைத்து அவசியமான முகவரி விவரங்களையும் உள்ளிடவும்");
      return;
    }
    if (!/^\d{10}$/.test(form.phone.trim())) {
      setError("சரியான 10 இலக்க தொலைபேசி எண்ணை உள்ளிடவும்");
      return;
    }
    if (!/^\d{6}$/.test(form.postalCode.trim())) {
      setError("சரியான 6 இலக்க அஞ்சல் குறியீட்டை (PIN code) உள்ளிடவும்");
      return;
    }
    try {
      setSaving(true);
      setError("");
      if (editing) await updateAddress(editing._id, form);
      else await createAddress(form);
      await load();
      setOpen(false);
    } catch (e: unknown) {
      setError(getErrorMessage(e, "முகவரியைச் சேமிக்க முடியவில்லை"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      setSaving(true);
      await deleteAddress(deleting._id);
      await load();
      setDeleting(null);
    } catch (e: unknown) {
      setError(getErrorMessage(e, "முகவரியை நீக்க முடியவில்லை"));
    } finally {
      setSaving(false);
    }
  };

  const makeDefault = async (id: string) => {
    try {
      await setDefaultAddress(id);
      await load();
    } catch (e: unknown) {
      setError(getErrorMessage(e, "முதன்மை முகவரியை மாற்ற முடியவில்லை"));
    }
  };

  return (
    <Paper elevation={0} sx={{ mt: 3, p: { xs: 3, sm: 4 }, border: "1px solid rgba(30,64,175,.12)", borderRadius: 4 }}>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 850 }}>எனது முகவரிகள்</Typography>
          <Typography color="text.secondary">விநியோக முகவரிகளைச் சேர்த்து நிர்வகிக்கவும்.</Typography>
        </Box>
        <Button variant="contained" startIcon={<AddLocationAltOutlinedIcon />} onClick={startNew}>முகவரி சேர்க்க</Button>
      </Stack>
      {loading ? (
        <Typography>ஏற்றப்படுகிறது…</Typography>
      ) : addresses.length === 0 ? (
        <Typography color="text.secondary">முகவரிகள் இன்னும் சேர்க்கப்படவில்லை.</Typography>
      ) : (
        <Grid container spacing={2}>
          {addresses.map((address) => (
            <Grid key={address._id} size={{ xs: 12, md: 6 }}>
              <Paper variant="outlined" sx={{ p: 2.5, height: "100%", borderWidth: address.isDefault ? 2 : 1, borderColor: address.isDefault ? "primary.main" : "divider" }}>
                <Stack direction="row" sx={{ justifyContent: "space-between" }}>
                  <Typography sx={{ fontWeight: 850 }}>{address.fullName}</Typography>
                  {address.isDefault && <Typography variant="caption" color="primary.main" sx={{ fontWeight: 800 }}>முதன்மை</Typography>}
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1.2, lineHeight: 1.8 }}>
                  {address.addressLine1}{address.addressLine2 ? `, ${address.addressLine2}` : ""}<br />
                  {address.city}, {address.state} {address.postalCode}<br />
                  {address.country}<br />
                  {address.phone}
                </Typography>
                <Stack direction="row" sx={{ mt: 1.5 }}>
                  <Tooltip title="திருத்து"><IconButton aria-label="முகவரியைத் திருத்து" onClick={() => startEdit(address)}><EditOutlinedIcon /></IconButton></Tooltip>
                  {!address.isDefault && <Tooltip title="முதன்மையாக அமைக்க"><IconButton aria-label="முதன்மை முகவரியாக அமைக்க" color="primary" onClick={() => void makeDefault(address._id)}><StarOutlineOutlinedIcon /></IconButton></Tooltip>}
                  <Tooltip title="நீக்கு"><IconButton aria-label="முகவரியை நீக்கு" color="error" onClick={() => setDeleting(address)}><DeleteOutlinedIcon /></IconButton></Tooltip>
                </Stack>
              </Paper>
            </Grid>
          ))}
        </Grid>
      )}
      <Dialog open={open} onClose={() => !saving && setOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 850 }}>{editing ? "முகவரியைத் திருத்து" : "புதிய முகவரி"}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            {fields.map(([field, label]) => (
              <Grid key={field} size={{ xs: 12, sm: field.startsWith("addressLine") ? 12 : 6 }}>
                <TextField
                  fullWidth
                  required={field !== "addressLine2"}
                  label={label}
                  value={String(form[field] ?? "")}
                  slotProps={
                    field === "phone"
                      ? { htmlInput: { inputMode: "numeric", maxLength: 10, pattern: "[0-9]{10}" } }
                      : field === "postalCode"
                        ? { htmlInput: { inputMode: "numeric", maxLength: 6, pattern: "[0-9]{6}" } }
                        : undefined
                  }
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      [field]:
                        field === "phone"
                          ? e.target.value.replace(/\D/g, "").slice(0, 10)
                          : field === "postalCode"
                            ? e.target.value.replace(/\D/g, "").slice(0, 6)
                            : e.target.value,
                    }))
                  }
                />
              </Grid>
            ))}
            <Grid size={{ xs: 12 }}>
              <FormControlLabel
                control={<Checkbox checked={Boolean(form.isDefault)} onChange={(e) => setForm((current) => ({ ...current, isDefault: e.target.checked }))} />}
                label="முதன்மை முகவரியாக அமைக்க"
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>ரத்து</Button>
          <Button variant="contained" disabled={saving} onClick={() => void save()}>{saving ? "சேமிக்கப்படுகிறது…" : "சேமிக்க"}</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(deleting)} onClose={() => !saving && setDeleting(null)}>
        <DialogTitle sx={{ fontWeight: 850 }}>முகவரியை நீக்கவா?</DialogTitle>
        <DialogContent><Typography>இந்த விநியோக முகவரியை நீக்க வேண்டுமா?</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)}>ரத்து</Button>
          <Button variant="contained" color="error" disabled={saving} onClick={() => void remove()}>நீக்கு</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
};
export default AddressManager;
