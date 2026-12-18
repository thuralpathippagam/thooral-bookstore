import { surfaces } from "../../design-system/theme/surfaces";
import { getBookUrl } from "../../utils/bookUrl";
import { formatPrice, formatLabel, type BookFormat } from "../../utils/bookPricing";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";

import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";

import {
  type CartData,
  getCart,
  getGuestCart,
  removeFromCart,
  removeFromGuestCart,
  updateCartItem,
  updateGuestCartItem,
} from "../../services/cartService";
import { getErrorMessage } from "../../utils/getErrorMessage";
import type { RootState } from "../../store/store";
import { getBookImages, cloudinaryImageUrl } from "../../utils/bookImages";
import { previewCartMembershipDiscount, type MembershipDiscountPreview } from "../../services/membershipService";

const Cart = () => {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.auth.user);

  const [cart, setCart] =
    useState<CartData | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [updatingBookId, setUpdatingBookId] =
    useState<string | null>(null);

  const [error, setError] =
    useState("");

  const busy = useRef(false);
  const [retry, setRetry] = useState(0);
  const [memberDiscount, setMemberDiscount] = useState<MembershipDiscountPreview | null>(null);
  useEffect(() => {
    let active = true;
    const loadCart = async () => {
      setLoading(true); setError("");
      try {
        const data = user ? await getCart() : getGuestCart();
        const memPreview = user ? await previewCartMembershipDiscount().catch(() => null) : null;

        if (active) {
          setCart(data);
          setMemberDiscount(memPreview);
        }
      } catch (error: unknown) {
        if (active) setError(getErrorMessage(error, "உங்கள் வாங்கும் கூடையை ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்."));
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadCart();
    return () => { active = false; };
  }, [user, retry]);

  const subtotal = useMemo(() => {
    if (!cart) {
      return 0;
    }

    return cart.cartItems.reduce(
      (total, item) => {
        const price =
          formatPrice(item.book, item.selectedFormat);

        return (
          total +
          price * item.quantity
        );
      },
      0
    );
  }, [cart]);

  const needsShipping = cart?.cartItems.some((item) => item.selectedFormat === "physical") ?? false;
  const estimatedShipping = !needsShipping || subtotal >= 1000 ? 0 : 50;
  const total = subtotal + estimatedShipping;

  const handleQuantityChange = async (
    bookId: string,
    quantity: number,
    selectedFormat: BookFormat
  ) => {
    if (quantity < 1) {
      return;
    }

    if (busy.current) return;
    busy.current = true;
    const previousCart = cart;
    setCart((current) => current ? {
      ...current,
      cartItems: current.cartItems.map((item) => item.book._id === bookId && item.selectedFormat === selectedFormat ? { ...item, quantity } : item),
    } : current);

    try {
      setUpdatingBookId(`${bookId}:${selectedFormat}`);
      setError("");

      const updatedCart = user ? await updateCartItem(bookId, quantity, selectedFormat) : updateGuestCartItem(bookId, quantity, selectedFormat);

      setCart(updatedCart);
    } catch (error: unknown) {
      setCart(previousCart);
      setError(getErrorMessage(error, "அளவை புதுப்பிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்."));
    } finally {
      busy.current = false;
      setUpdatingBookId(null);
    }
  };

  const handleRemove = async (
    bookId: string,
    selectedFormat: BookFormat
  ) => {
    if (busy.current) return;
    busy.current = true;
    const previousCart = cart;
    setCart((current) => current ? { ...current, cartItems: current.cartItems.filter((item) => item.book._id !== bookId || item.selectedFormat !== selectedFormat) } : current);

    try {
      setUpdatingBookId(`${bookId}:${selectedFormat}`);
      setError("");

      const updatedCart = user ? await removeFromCart(bookId, selectedFormat) : removeFromGuestCart(bookId, selectedFormat);

      setCart(updatedCart);
    } catch (error: unknown) {
      setCart(previousCart);
      setError(getErrorMessage(error, "இந்த பொருளை நீக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்."));
    } finally {
      busy.current = false;
      setUpdatingBookId(null);
    }
  };

  if (loading) {
    return (
      <Box
        sx={{
          minHeight: 400,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (!cart && error) return <Container maxWidth="md" sx={{ py: 6 }}><Alert severity="error" action={<Button onClick={() => setRetry(value => value + 1)}>மீண்டும்</Button>}>{error}</Alert></Container>;

  if (!cart || cart.cartItems.length === 0) {
    return (
      <Container
        maxWidth="lg"
        sx={{
          py: 8,
          textAlign: "center",
        }}
      >
        <Typography
          variant="h4"
          sx={{
            fontWeight: 700,
          }}
        >
          உங்கள் வாங்கும் கூடை காலியாக உள்ளது
        </Typography>

        <Typography
          color="text.secondary"
          sx={{
            mt: 1,
            mb: 3,
          }}
        >
          உங்கள் வாங்கும் கூடையில் புத்தகங்களைச் சேர்த்து தொடர்ந்து வாங்குங்கள்.
        </Typography>

        <Button
          variant="contained"
          onClick={() =>
            navigate("/books")
          }
        >
          புத்தகங்களைப் பாருங்கள்
        </Button>
      </Container>
    );
  }

  return (
    <Container
      maxWidth="lg"
      sx={{ py: { xs: 4, md: 6 } }}
    >
      <Typography
        component="h1" variant="h4"
        sx={{
          fontWeight: 700,
          mb: 4,
        }}
      >
        உங்கள் வாங்கும் கூடை
      </Typography>

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
        >
          {error}
        </Alert>
      )}

      <Stack
        direction={{
          xs: "column",
          lg: "row",
        }}
        spacing={4}
        sx={{alignItems:"flex-start"}}
      >
        {/* Cart Items */}
        <Stack
          spacing={2}
          sx={{
            flex: 1,
            width: "100%",
          }}
        >
          {cart.cartItems.map((item) => {
            const price =
              formatPrice(item.book, item.selectedFormat);

            const isUpdating =
              updatingBookId ===
              `${item.book._id}:${item.selectedFormat}` || updatingBookId !== null;

            return (
              <Box
                key={`${item.book._id}:${item.selectedFormat}`}
                sx={{
                  display: "flex",
                  gap: 2,
                  p: 2,
                  bgcolor:
                    "background.paper",
                  border: "1px solid",
                  borderColor: surfaces.border,
                  borderRadius: 3,
                }}
              >
                <Box
                  component="img"
                  src={
                    (getBookImages(item.book)[0]?.url ? cloudinaryImageUrl(getBookImages(item.book)[0].url, 180) : undefined) ||
                    "/thooral-logo.jpeg"
                  }
                  onError={event => { event.currentTarget.onerror = null; if (!event.currentTarget.src.endsWith("/thooral-logo.jpeg")) event.currentTarget.src = "/thooral-logo.jpeg"; }} alt={item.book.title}
                  sx={{
                    width: {
                      xs: 76,
                      sm: 120,
                    },
                    height: {
                      xs: 108,
                      sm: 150,
                    },
                    objectFit: "contain",
                    bgcolor: "grey.50",
                    borderRadius: 2,
                    flexShrink: 0,
                  }}
                />

                <Stack
                  spacing={1}
                  sx={{
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  <Typography component={Link} to={item.book.isDiaryCalendar ? `/diary-calendar/${item.book.slug}` : getBookUrl(item.book)}
                    sx={{ textDecoration: "none", color: "text.primary", overflowWrap: "anywhere",
                      fontWeight: 700,
                    }}
                  >
                    {item.book.title}
                  </Typography>

                  <Typography variant="body2" color="text.secondary">
                    {!item.book.isDiaryCalendar && <>{item.book.author} · </>}
                    <Box component="span" sx={{ bgcolor: surfaces.accent, color: "primary.main", px: 1, borderRadius: 1 }}>{formatLabel(item.selectedFormat)}</Box>
                  </Typography>

                  <Typography
                    color="primary.main"
                    sx={{
                      fontWeight: 700,
                    }}
                  >
                    ₹{price.toFixed(2)}
                  </Typography>

                  <Stack
                    direction="row"
                    useFlexGap
                    spacing={0.75}
                    sx={{ mt: 1, alignItems: "center", flexWrap: "wrap", rowGap: 0.75 }}
                  >
                    <Typography variant="body2" color="text.secondary">அளவு</Typography>
                    {item.selectedFormat === "ebook" && <Typography sx={{ fontWeight: 600 }}>{item.quantity}</Typography>}
                    {item.selectedFormat === "physical" && <><IconButton
                      aria-label="அளவைக் குறைக்க" sx={{ width: 40, height: 40 }} size="small"
                      disabled={
                        isUpdating ||
                         item.quantity <= 1
                      }
                      onClick={() =>
                        handleQuantityChange(
                          item.book._id,
                          item.quantity - 1, item.selectedFormat
                        )
                      }
                    >
                      <RemoveIcon />
                    </IconButton>

                    <Typography
                      sx={{
                        minWidth: 26,
                        textAlign: "center",
                        fontWeight: 600,
                      }}
                    >
                      {item.quantity}
                    </Typography>

                    <IconButton
                      aria-label="அளவைக் கூட்ட"
                      sx={{ width: 40, height: 40 }}
                      size="small"
                      disabled={
                        isUpdating ||
                        (

                          item.quantity >=
                            item.book.stock
                        )
                      }
                      onClick={() =>
                        handleQuantityChange(
                          item.book._id,
                          item.quantity + 1, item.selectedFormat
                        )
                      }
                    >
                      <AddIcon />
                    </IconButton></>}

                    <IconButton
                      aria-label="பொருளை நீக்கு" color="error"
                      sx={{
                        ml: "auto",
                        width: 40,
                        height: 40,
                      }}
                      disabled={isUpdating}
                      onClick={() =>
                        handleRemove(
                          item.book._id, item.selectedFormat
                        )
                      }
                    >
                      <DeleteOutlineIcon />
                    </IconButton>
                  </Stack>
                  <Typography sx={{ fontWeight: 700, color: "primary.dark" }}>
                    பொருளின் மொத்தம்: ₹{(price * item.quantity).toFixed(2)}
                  </Typography>
                </Stack>
              </Box>
            );
          })}
        </Stack>

        {/* Summary */}
        <Box
          sx={{
            width: {
              xs: "100%",
              lg: 360,
            },
            p: { xs: 2.5, sm: 3 },
            bgcolor: "background.paper",
            border: "1px solid",
            borderColor: surfaces.border,
            borderRadius: 4,
            boxShadow: surfaces.shadow,
            position: {
              lg: "sticky",
            },
            top: {
              lg: 110,
            },
          }}
        >
          <Typography
            variant="h5"
            sx={{
              fontWeight: 700,
              mb: 0.5,
              letterSpacing: "-0.02em",
            }}
          >
            ஆர்டர் சுருக்கம்
          </Typography>

          <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
            {cart.cartItems.length} {cart.cartItems.length === 1 ? "பொருள்" : "பொருள்கள்"} உங்கள் ஆர்டரில் உள்ளன
          </Typography>

          {needsShipping && (
            <Box
              sx={{
                mb: 2.5,
                p: 1.5,
                borderRadius: 2.5,
                bgcolor: subtotal >= 1000 ? "rgba(46, 125, 50, 0.08)" : surfaces.subtle,
                border: "1px solid",
                borderColor: subtotal >= 1000 ? "rgba(46, 125, 50, 0.25)" : surfaces.border,
              }}
            >
              <Typography variant="caption" sx={{ display: "block", fontWeight: 700, color: subtotal >= 1000 ? "success.dark" : "primary.dark", lineHeight: 1.6 }}>
                {subtotal >= 1000
                  ? "வாழ்த்துகள்! உங்கள் ஆர்டருக்கு இலவச விநியோகம் கிடைக்கிறது."
                  : `இலவச விநியோகத்திற்கு இன்னும் ₹${(1000 - subtotal).toFixed(0)} மதிப்புள்ள நூல்களைச் சேர்க்கவும் (₹1,000+ ஆர்டர்களுக்கு இலவசம்).`}
              </Typography>
              <Box sx={{ mt: 1, height: 6, borderRadius: 3, bgcolor: "rgba(23,37,84,0.1)", overflow: "hidden" }}>
                <Box
                  sx={{
                    height: "100%",
                    width: `${Math.min(100, Math.round((subtotal / 1000) * 100))}%`,
                    bgcolor: subtotal >= 1000 ? "success.main" : "secondary.main",
                    transition: "width 250ms ease",
                  }}
                />
              </Box>
            </Box>
          )}

          <Stack spacing={2.25}>
            <Stack
              direction="row"
              sx={{ justifyContent: "space-between", alignItems: "center" }}
            >
              <Typography color="text.secondary">
                மொத்த தொகை
              </Typography>

              <Typography sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                ₹{subtotal.toFixed(2)}
              </Typography>
            </Stack>

            <Stack
              direction="row"
              sx={{ justifyContent: "space-between", alignItems: "flex-start", gap: 2 }}
            >
              <Typography color="text.secondary">
                விநியோகம்
              </Typography>

              <Typography sx={{ textAlign: "right", maxWidth: "58%", fontSize: "0.875rem", lineHeight: 1.45 }}>
                {needsShipping ? (estimatedShipping === 0 ? "இலவசம்" : `₹${estimatedShipping.toFixed(2)}`) : "டிஜிட்டல் வழங்கல்"}
              </Typography>
            </Stack>

            {memberDiscount?.eligible && memberDiscount.membershipDiscount > 0 && (
              <Stack
                direction="row"
                sx={{ justifyContent: "space-between", alignItems: "center", gap: 2 }}
              >
                <Typography color="success.main" sx={{ fontSize: "0.875rem", fontWeight: 600 }}>
                  சந்தா உறுப்பினர் தள்ளுபடி
                </Typography>
                <Typography color="success.main" sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                  −₹{memberDiscount.membershipDiscount.toFixed(2)}
                </Typography>
              </Stack>
            )}

            <Box
              sx={{
                borderTop: "1px dashed",
                borderColor: "divider",
                pt: 2.25,
                mt: 0.5,
              }}
            >
              <Stack
                direction="row"
                sx={{ justifyContent: "space-between", alignItems: "baseline", gap: 2 }}
              >
                <Typography
                  variant="subtitle1"
                  sx={{ fontWeight: 700 }}
                >
                  மொத்தம்
                </Typography>

                <Typography
                  variant="h5"
                  color="primary.main"
                  sx={{ fontWeight: 800, letterSpacing: "-0.025em", fontVariantNumeric: "tabular-nums" }}
                >
                  ₹{Math.max(0, total - (memberDiscount?.eligible ? memberDiscount.membershipDiscount : 0)).toFixed(2)}
                </Typography>
              </Stack>
            </Box>

            <Button
              variant="contained"
              disabled={updatingBookId !== null} size="large"
              fullWidth
              sx={{ minHeight: 52, borderRadius: 2.5, fontWeight: 700, textTransform: "none", boxShadow: "none" }}
              onClick={() =>
                navigate("/checkout")
              }
            >
              கட்டணத்திற்குச் செல்லவும்
            </Button>

            <Button
              variant="text"
              sx={{ textTransform: "none", fontWeight: 600 }}
              onClick={() =>
                navigate("/books")
              }
            >
              மேலும் புத்தகங்கள் பார்க்க
            </Button>
          </Stack>
        </Box>
      </Stack>
    </Container>
  );
};

export default Cart;
