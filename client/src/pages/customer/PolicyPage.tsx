import { surfaces } from "../../design-system/theme/surfaces";
import { useEffect } from "react";
import { Box, Container, Link, Typography } from "@mui/material";
import { Link as RouterLink, useLocation } from "react-router-dom";
import PolicyLinks from "../../components/PolicyLinks";

const policies = {
  terms: { title: "Terms & Conditions", sections: [
    ["Using the bookstore", "These terms cover your use of Thooral Publishing’s bookstore. Provide accurate account and order details, keep your login credentials private, and contact us if you suspect unauthorised access. Do not misuse the service or infringe others’ rights."],
    ["Books, prices and payment", "Check the selected format (printed book or PDF), quantity, price, discounts and delivery charges before paying. Payments are processed through Razorpay. Availability and the payable amount are checked when an order is created; payment confirmation is required before fulfilment."],
    ["Orders and support", "For order changes, cancellation, delivery problems or payment discrepancies, contact us with your order reference. The shipping, refund and digital product policies explain the relevant purchase conditions. Do not send passwords, OTPs or full payment credentials."],
    ["Copyright and your rights", "Books and site content remain protected by their owners’ intellectual property rights. Buying a copy does not transfer copyright. Nothing in these terms removes consumer rights available under applicable law."],
    ["Policy changes", "Review the policies before each purchase. The policy version acknowledged at checkout is recorded with your order. Questions about these terms can be sent through our Contact page."],
  ] },
  privacy: { title: "Privacy Policy", sections: [
    ["Information used by the store", "We process information you provide when creating an account, signing in, placing orders, submitting reviews or contacting support. This can include your name, email, phone number, delivery address, cart, order details and messages. Google sign-in provides account information needed to authenticate you."],
    ["Purpose and service providers", "Information is used to manage accounts, process payments and orders, arrange delivery, respond to requests and protect the service. Relevant data is shared with providers involved in these tasks, including payment, hosting, email and delivery services. Razorpay processes payment details; this store records payment references and status."],
    ["Cookies and browser storage", "Authentication mechanisms maintain your session. Browser storage keeps guest-cart information so it can remain available between visits. Clearing browser storage may remove that cart; blocking authentication storage may prevent sign-in. Google and Razorpay may process information under their own privacy notices when you use those services."],
    ["Retention and requests", "Account and transaction information is retained for operating the store, handling support and meeting applicable recordkeeping obligations. Contact us to request access, correction or deletion of your information. Some transaction records may need to be retained even after an account deletion request."],
    ["Contact", "Use the Contact page for privacy questions or data requests. Never include your password, OTP or payment security codes in a message."],
  ] },
  shipping: { title: "Shipping & Delivery Policy", sections: [
    ["Printed books", "Physical delivery applies to printed books. Provide a complete address, postal code and reachable phone number. Confirm delivery availability and an estimated delivery time with us before ordering if these details are not stated for your location."],
    ["Charges", "The current checkout calculation charges ₹50 for orders containing printed books when the book subtotal is below ₹1,000, and no shipping fee at or above ₹1,000. PDF-only orders have no shipping fee. Review the final amount before payment."],
    ["Dispatch and delivery questions", "Delivery depends on availability, destination and carrier service. Contact us with your order reference for dispatch information, tracking availability, delays or a missing parcel. An order confirmation is not a delivery confirmation."],
    ["Damaged or incorrect deliveries", "Contact us promptly if your parcel contains the wrong book or arrives damaged. Keep the packaging and share relevant photos where available so we can investigate. See the returns and refunds policy for assistance."],
  ] },
  refund: { title: "Cancellation, Returns & Refunds", sections: [
    ["Requesting cancellation", "Contact us as soon as possible with your order reference if you need to cancel. We will check payment and fulfilment status before confirming what can be cancelled. Sending a request alone does not confirm cancellation."],
    ["Wrong, damaged or missing items", "Tell us which item is affected and describe the problem. Include your order reference and photos where relevant. We will review the issue and communicate the available replacement, return or refund resolution, without limiting applicable consumer rights."],
    ["Return instructions and refunds", "Contact us before returning a book to obtain the return address, instructions and confirmation of any return shipping costs. Ask support to confirm eligibility, any applicable request window and expected refund timing for your order; do not assume an automatic return or refund has been approved."],
    ["Payment issues and digital purchases", "Report duplicate charges or a paid order that is not confirmed with its payment reference. For PDF access failures, incorrect files or other digital issues, contact us for investigation. Digital purchases are not subject to physical return shipping; statutory remedies remain available."],
  ] },
  digital: { title: "Digital Products Policy", sections: [
    ["Choose the correct format", "An e-book/PDF purchase is a digital product, not a printed copy. Review the selected format and price before paying. PDF-only purchases do not require a shipping address or shipping fee."],
    ["Delivery and access", "Check the product’s access and delivery instructions before purchasing. If the delivery method or access period is not specified, contact us to confirm it first. Do not assume that payment automatically provides an immediate download. Contact support with your order reference if you cannot access a purchased file."],
    ["Permitted use", "Unless the product states a different licence, purchased digital books are for your personal reading. Do not redistribute, resell or publicly upload copyrighted files without the rights holder’s permission."],
    ["Compatibility and problems", "PDF products require a device and software capable of opening PDF files. Report corrupt or incorrect files and access problems through the Contact page. See the refund policy for purchase issues; these terms do not exclude applicable consumer rights."],
  ] },
};

export default function PolicyPage({ policy }: { policy: keyof typeof policies }) {
  const page = policies[policy];
  const { hash } = useLocation();
  const purchaseSections = ["shipping", "refund", "digital"] as const;
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [hash, policy]);
  useEffect(() => { const previous = document.title; document.title = `${page.title} | Thooral Publishing`; return () => { document.title = previous; }; }, [page.title]);
  return <Container maxWidth="md" sx={{ py: { xs: 4, md: 7 } }}>
    <Typography component="h1" variant="h3" sx={{ fontWeight: 750, mb: 2 }}>{page.title}</Typography>
    <Typography color="text.secondary" sx={{ mb: 4 }}>Policy version: 2026-09-20</Typography>
    {policy === "terms" && <Box component="nav" aria-label="Purchase policy sections" sx={{ display: "flex", flexWrap: "wrap", gap: 2, p: 2.5, mb: 4, bgcolor: surfaces.subtle, borderRadius: 2 }}>
      {purchaseSections.map(key => <Link key={key} href={`#${key}`}>{policies[key].title}</Link>)}
    </Box>}
    {page.sections.map(([heading, text]) => <Box component="section" key={heading} sx={{ mb: 4 }}><Typography component="h2" variant="h6" sx={{ mb: 1, fontWeight: 700 }}>{heading}</Typography><Typography sx={{ lineHeight: 1.9 }}>{text}</Typography></Box>)}
    {policy === "terms" && purchaseSections.map(key => <Box component="section" id={key} key={key} aria-labelledby={`${key}-heading`} sx={{ mt: 5, pt: 3, borderTop: "1px solid", borderColor: "divider", scrollMarginTop: 120 }}>
      <Typography id={`${key}-heading`} component="h2" variant="h5" sx={{ mb: 3, fontWeight: 750 }}>{policies[key].title}</Typography>
      {policies[key].sections.map(([heading, text]) => <Box key={heading} sx={{ mb: 3 }}><Typography component="h3" variant="h6" sx={{ mb: 1, fontWeight: 700 }}>{heading}</Typography><Typography sx={{ lineHeight: 1.9 }}>{text}</Typography></Box>)}
    </Box>)}
    <Link component={RouterLink} to="/contact">Contact us for policy or order questions</Link>
    <PolicyLinks />
  </Container>;
}
