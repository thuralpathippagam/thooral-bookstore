import { useState } from "react";
import {
  Box,
  Button,
  Rating,
  Stack,
  Typography,
} from "@mui/material";
import AutoStoriesOutlinedIcon from "@mui/icons-material/AutoStoriesOutlined";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import { Link } from "react-router-dom";

import { surfaces } from "../../design-system/theme/surfaces";
import {
  defaultFormat,
  formatPrice,
  regularPrice,
} from "../../utils/bookPricing";
import type { Book } from "../../services/bookService";
import { getBookUrl } from "../../utils/bookUrl";
import { getBookImages, cloudinaryImageUrl } from "../../utils/bookImages";

interface BookCardProps {
  book: Book;
  compact?: boolean;
}

const priceFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

const BookCard = ({ book }: BookCardProps) => {
  const [failedImage, setFailedImage] = useState<string>();

  const imageUrl = getBookImages(book)[0]?.url;

  const currentPrice = formatPrice(book, defaultFormat(book));

  const basePrice =
    regularPrice(book, defaultFormat(book)) ?? currentPrice;

  const hasOffer =
    Number.isFinite(basePrice) &&
    Number.isFinite(currentPrice) &&
    basePrice > 0 &&
    currentPrice >= 0 &&
    currentPrice < basePrice;

  const discountPercentage = hasOffer
    ? Math.round((1 - currentPrice / basePrice) * 100)
    : 0;

  const reviewCount = Math.max(0, book.reviewCount || 0);

  const rating = reviewCount
    ? Math.min(5, Math.max(0, book.averageRating || 0))
    : 0;

  const bookUrl = getBookUrl(book);
  const isOutOfStock = !book.isUpcoming && book.bookType === "physical" && book.stock <= 0;

  return (
    <Box
      component="article"
      sx={{
        width: "100%",
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        border: 0,
        bgcolor: "transparent",
        p: 0,
        overflow: "hidden",
      }}
    >
      {/* =========================
          BOOK COVER
      ========================== */}

      <Box
        component={Link}
        to={bookUrl}
        aria-label={`${book.title} — நூலைப் பார்க்க`}
        sx={{
          position: "relative",
          width: "100%",
          aspectRatio: "3 / 4",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          bgcolor: surfaces.image,
          textDecoration: "none",
          borderRadius: "6px",
          "&:focus-visible": {
            outline: "2px solid",
            outlineColor: "primary.main",
            outlineOffset: 2,
          },
          "& img": {
            transition: "transform 250ms ease",
          },
          "&:hover img": {
            transform: "scale(1.025)",
          },
          "@media (prefers-reduced-motion: reduce)": {
            "& img": {
              transition: "none",
            },
            "&:hover img": {
              transform: "none",
            },
          },
        }}
      >
        {imageUrl && failedImage !== imageUrl ? (
          <Box
            component="img"
            src={cloudinaryImageUrl(imageUrl, 480)}
            alt={book.title}
            loading="lazy"
            decoding="async"
            onError={() => setFailedImage(imageUrl)}
            sx={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
              display: "block",
            }}
          />
        ) : (
          <AutoStoriesOutlinedIcon
            aria-label="அட்டைப்படம் இல்லை"
            sx={{
              fontSize: 38,
              color: "text.secondary",
            }}
          />
        )}

        {/* Status / Format Badge (Top Left) */}
        {(book.isUpcoming || isOutOfStock || book.bookType === "ebook") && (
          <Box
            component="span"
            sx={{
              position: "absolute",
              top: 8,
              left: 8,
              px: 0.85,
              py: 0.35,
              borderRadius: "5px",
              bgcolor: book.isUpcoming
                ? "primary.dark"
                : isOutOfStock
                  ? "error.dark"
                  : "#1E40AF",
              color: "#FFFFFF",
              fontSize: 10.5,
              fontWeight: 700,
              lineHeight: 1.35,
              boxShadow: "0 2px 7px rgba(0,0,0,0.12)",
            }}
          >
            {book.isUpcoming
              ? "விரைவில்"
              : isOutOfStock
                ? "கையிருப்பில் இல்லை"
                : "PDF மின்னூல்"}
          </Box>
        )}

        {/* Discount Badge (Top Right) */}
        {hasOffer && (
          <Box
            component="span"
            sx={{
              position: "absolute",
              top: 8,
              right: 8,
              display: "flex",
              alignItems: "center",
              gap: 0.35,
              px: 0.8,
              py: 0.35,
              borderRadius: "5px",
              bgcolor: "secondary.light",
              color: "primary.dark",
              fontSize: 10.5,
              fontWeight: 800,
              lineHeight: 1.4,
              boxShadow: "0 2px 7px rgba(0,0,0,0.08)",
            }}
          >
            <LocalOfferOutlinedIcon sx={{ fontSize: 12 }} />
            {discountPercentage}%
          </Box>
        )}
      </Box>

      {/* =========================
          BOOK INFORMATION
      ========================== */}

      <Box
        sx={{
          pt: 1,
          px: 0,
          pb: 0,
        }}
      >
        {/* Title */}
        <Typography
          component={Link}
          to={bookUrl}
          title={book.title}
          sx={{
            display: "-webkit-box",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: 2,
            overflow: "hidden",
            color: "text.primary",
            textDecoration: "none",
            fontSize: {
              xs: 13.5,
              sm: 14,
            },
            fontWeight: 700,
            lineHeight: 1.45,
            minHeight: "2.9em",
            letterSpacing: "-0.05px",
            "&:hover": {
              color: "primary.main",
            },
          }}
        >
          {book.title}
        </Typography>

        {/* Author */}
        <Typography
          noWrap
          title={book.author}
          sx={{
            mt: 0.35,
            color: "text.secondary",
            fontSize: 12.5,
            lineHeight: 1.5,
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {book.author}
        </Typography>

        {/* Rating */}
        <Stack
          direction="row"
          sx={{
            mt: 0.45,
            minHeight: 20,
            alignItems: "center",
            gap: 0.5,
          }}
        >
          {reviewCount > 0 ? (
            <>
              <Rating
                value={rating}
                precision={0.5}
                readOnly
                size="small"
                aria-label={`${rating.toFixed(1)} out of 5 stars`}
                sx={{
                  fontSize: 14,
                  color: "secondary.dark",
                  "& .MuiRating-iconEmpty": {
                    color: "rgba(23,37,84,0.22)",
                  },
                }}
              />

              <Typography
                sx={{
                  fontSize: 11.5,
                  color: "text.secondary",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {rating.toFixed(1)} ({reviewCount})
              </Typography>
            </>
          ) : (
            <Typography
              sx={{
                fontSize: 11.5,
                color: "text.secondary",
              }}
            >
              மதிப்புரைகள் இல்லை
            </Typography>
          )}
        </Stack>

        {/* =========================
            PRICE
        ========================== */}

        <Stack
          direction="row"
          sx={{
            mt: 0.65,
            gap: 0.75,
            alignItems: "baseline",
            flexWrap: "wrap",
          }}
        >
          <Typography
            sx={{
              fontSize: {
                xs: 16,
                sm: 17,
              },
              fontWeight: 800,
              color: "primary.dark",
              lineHeight: 1.2,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {priceFormatter.format(currentPrice)}
          </Typography>

          {hasOffer && (
            <Typography
              component="del"
              aria-label={`அசல் விலை ${priceFormatter.format(basePrice)}`}
              sx={{
                fontSize: 12,
                color: "text.secondary",
                lineHeight: 1.2,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {priceFormatter.format(basePrice)}
            </Typography>
          )}
        </Stack>

        {/* =========================
            VIEW BOOK
        ========================== */}

        <Button
          component={Link}
          to={bookUrl}
          variant="text"
          fullWidth
          endIcon={
            <ArrowForwardRoundedIcon
              sx={{
                fontSize: 16,
              }}
            />
          }
          sx={{
            mt: 0.5,
            minHeight: 40,
            justifyContent: "flex-start",
            px: 0,
            py: 0.5,
            color: "primary.main",
            fontSize: 12.5,
            fontWeight: 700,
            textTransform: "none",
            "& .MuiButton-endIcon": {
              marginLeft: 0.35,
            },
            "&:hover": {
              bgcolor: "transparent",
              color: "primary.dark",
              "& .MuiSvgIcon-root": {
                transform: "translateX(3px)",
              },
            },
            "& .MuiSvgIcon-root": {
              transition: "transform 150ms ease",
            },
          }}
        >
          நூலைப் பார்க்க
        </Button>
      </Box>
    </Box>
  );
};

export default BookCard;
