export const catalog = {
  "air-conditioner": "Air Conditioner",
  refrigerator: "Refrigerator",
  "washing-machine": "Washing Machine",
  "kitchen-appliances": "Kitchen Appliances",
  "tv-repair": "TV Repair",
  "water-purifier": "Water Purifier",
  geyser: "Geyser",
  plumber: "Plumber",
  electrician: "Electrician",
  "water-tank-cleaning": "Water Tank Cleaning",
  "movers-and-packers": "Movers and Packers",
};
export const cities = ["Mumbai", "Faridabad", "Ballabhgarh", "Palwal", "Hodal"];
export const state = (city: string) =>
  city === "Mumbai" ? "Maharashtra" : "Haryana";
export const times = ["09:00", "11:00", "13:00", "15:00", "17:00"];
export const day = (n = 0, date = new Date()) =>
  new Date(date.getTime() + 19800000 + n * 86400000).toISOString().slice(0, 10);
export const month = (date = new Date()) => day(0, date).slice(0, 7);
export const rupees = (paise: number) =>
  "₹" + (paise / 100).toLocaleString("en-IN");
export const fee = (n: number) => Math.min(14900, n * 1000);
export const flow = [
  "PENDING",
  "ACCEPTED",
  "ON_THE_WAY",
  "ARRIVED",
  "IN_PROGRESS",
  "COMPLETION_PENDING",
  "COMPLETED",
];
export const terms =
  "₹10 per distinct customer with a confirmed completion each calendar month (IST), capped at ₹149 per provider. No upfront fee, no charge for cancellations or repeat customers that month.";
export const policies = {
  TERMS:
    "Adults only. Give accurate information and keep account credentials private. Service contracts are between the customer and independent provider.",
  PRIVACY:
    "We use account and visit details for matching, safety, support and billing. Assigned providers can see your booking address. Only authorised staff review verification evidence. Do not upload government ID numbers.",
  CUSTOMER:
    "Confirm the scope and price before work begins. Arrange access at the agreed time.",
  PROVIDER:
    terms +
    " Pay the displayed balance directly to the operator by the seventh of the following month. The operator checks payment references manually.",
  CANCELLATION:
    "Either party may cancel before work starts. No cancellation fee. Contact support through the booking for later changes.",
  REFUND:
    "Service payments go directly to providers. Request a refund through a dispute. The parties settle refunds directly. Contact support to correct platform fees.",
  COMPLETION:
    "Customers confirm completion after inspecting work. Only then is a platform fee accrued.",
  PRICING:
    "Prices are in INR. A new quotation needs customer approval. No platform booking fee for customers.",
  VERIFICATION:
    "Providers supply a work sample and business details. Approval indicates a manual review, not a safety guarantee.",
  SAFETY:
    "Do not share passwords or payment codes. Stop unsafe work and seek local emergency assistance if needed.",
  REVIEWS:
    "Only customers with a completed visit may review it once. Abusive reviews may be hidden after moderation.",
  DISPUTES:
    "Use Report an issue on a booking. Include the facts without sensitive personal data. Staff can record a resolution.",
  RETENTION:
    "Booking, consent and billing records are kept for operational, dispute and applicable legal obligations. Contact the operator for the current retention schedule.",
  DELETION:
    "Request closure from Account. Access ends on closure. Financial or legal records may need to be retained.",
  GRIEVANCE:
    "Use the operator contact in Account for privacy, safety, payment or service complaints. Quote your booking number.",
};
