import { Box, Skeleton } from "@mui/material";

export default function BookGridSkeleton({ compact = false }: { compact?: boolean }) {
  return <Box role="status" aria-label="நூல்கள் ஏற்றப்படுகின்றன" sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))", lg: "repeat(6, minmax(0, 1fr))" }, gap: { xs: 1, sm: 1.5, md: 2 } }}>
    {Array.from({ length: 6 }, (_, index) => <Box key={index} aria-hidden="true" sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2, overflow: "hidden", bgcolor: "background.paper" }}>
      <Skeleton variant="rectangular" sx={{ aspectRatio: compact ? "3 / 2" : "4 / 5", height: "auto" }} />
      <Box sx={{ p: 1.5 }}><Skeleton width="90%" /><Skeleton width="65%" /><Skeleton width="40%" height={32} /></Box>
    </Box>)}
  </Box>;
}
