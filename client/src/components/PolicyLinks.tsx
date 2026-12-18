import { Link, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

// eslint-disable-next-line react-refresh/only-export-components
export const policyLinks = [
  ["Terms & Conditions", "/terms"],
  ["Privacy Policy", "/privacy"],
] as const;

export default function PolicyLinks({ account = false }: { account?: boolean }) {
  return <Stack spacing={1} sx={{ my: 2 }}>
    {account && <Typography variant="body2" color="text.secondary">தொடர்வதற்கு முன் விதிமுறைகளையும் தனியுரிமைக் கொள்கையையும் படிக்கவும். / Please review our Terms and Privacy Policy before continuing.</Typography>}
    <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 1.5 }}>
      {(account ? policyLinks.slice(0, 2) : policyLinks).map(([label, path]) => <Link key={path} component={RouterLink} to={path} target="_blank" rel="noopener noreferrer" color="inherit" sx={{ fontSize: 13 }}>{label}<span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" }}> (opens in a new tab)</span></Link>)}
    </Stack>
  </Stack>;
}
