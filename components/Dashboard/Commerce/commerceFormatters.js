const CURRENCY_SYMBOLS = {
  NGN: "₦",
  USD: "$",
  GBP: "£",
  EUR: "€",
};

export function getCurrencySymbol(currency = "NGN") {
  const code = String(currency || "NGN").toUpperCase();
  return CURRENCY_SYMBOLS[code] || `${code} `;
}

export function formatCommerceMoney(amount, currency = "NGN", { compact = false } = {}) {
  const code = String(currency || "NGN").toUpperCase();
  const prefix = getCurrencySymbol(code);
  const numeric = Number(amount);

  if (amount === null || amount === undefined || Number.isNaN(numeric)) {
    return compact ? `${prefix}0` : `${prefix}0.00`;
  }

  const sign = numeric < 0 ? "-" : "";
  const abs = Math.abs(numeric);

  if (compact) {
    const formatted = new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: abs >= 1000 ? 1 : 0,
    }).format(abs);
    return `${sign}${prefix}${formatted}`;
  }

  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${sign}${prefix}${formatted}`;
}

export function formatCompactMoney(amount, currency = "NGN") {
  return formatCommerceMoney(amount, currency, { compact: true });
}

export function formatPercent(value, decimals = 1) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  return `${Number(value).toFixed(decimals)}%`;
}

export function formatDelta(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return {
      label: "—",
      isPositive: false,
      isNegative: false,
      isNeutral: true,
    };
  }

  const numeric = Number(value);
  if (numeric > 0) {
    return {
      label: `+${numeric.toFixed(1)}%`,
      isPositive: true,
      isNegative: false,
      isNeutral: false,
    };
  }
  if (numeric < 0) {
    return {
      label: `${numeric.toFixed(1)}%`,
      isPositive: false,
      isNegative: true,
      isNeutral: false,
    };
  }
  return {
    label: "0.0%",
    isPositive: false,
    isNegative: false,
    isNeutral: true,
  };
}

export const COMMERCE_CHANNEL_OPTIONS = [
  { value: "STOREFRONT_WEB", label: "Storefront Web" },
  { value: "POS", label: "POS" },
  { value: "PAYMENT_LINK", label: "Payment Links" },
  { value: "TELEGRAM_AI", label: "Telegram AI" },
  { value: "WHATSAPP_AI", label: "WhatsApp AI" },
  { value: "EXTERNAL_CHOWDECK", label: "External/Chowdeck" },
];

export const ORDER_STATUS_OPTIONS = [
  { value: "PENDING", label: "Pending" },
  { value: "PROCESSING", label: "Processing" },
  { value: "SHIPPED", label: "Shipped" },
  { value: "IN_TRANSIT", label: "In Transit" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "FAILED", label: "Failed" },
  { value: "ABANDONED", label: "Abandoned" },
  { value: "RETURNED", label: "Returned" },
  { value: "PARTIALLY_RETURNED", label: "Partially Returned" },
];

export const PAYMENT_STATUS_OPTIONS = [
  { value: "SUCCESS", label: "Paid" },
  { value: "PENDING", label: "Pending" },
  { value: "PROCESSING", label: "Processing" },
  { value: "FAILED", label: "Failed" },
  { value: "REFUNDED", label: "Refunded" },
  { value: "PARTIALLY_REFUNDED", label: "Partially Refunded" },
  { value: "PARTIALLY_PAID", label: "Partially Paid" },
  { value: "ABANDONED", label: "Abandoned" },
];

export const PAYMENT_GATEWAY_OPTIONS = [
  { value: "PAYSTACK", label: "Paystack" },
  { value: "MONNIFY", label: "Monnify" },
  { value: "OFFLINE", label: "Offline" },
  { value: "FLUTTERWAVE", label: "Flutterwave" },
  { value: "STRIPE", label: "Stripe" },
  { value: "EXTERNAL", label: "External" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
];

export const WATCHLIST_SIGNAL_META = {
  SALES_DROP: {
    key: "SALES_DROP",
    label: "Sales Drop",
    icon: "trending_down",
    badgeClass: "bg-rose-50 text-rose-700 border border-rose-200",
    pillActiveClass: "bg-rose-600 text-white border-rose-600",
    description: "Paid revenue dropped significantly compared to the prior period.",
  },
  HIGH_PAYMENT_FAILURE: {
    key: "HIGH_PAYMENT_FAILURE",
    label: "High Payment Failure",
    icon: "credit_card_off",
    badgeClass: "bg-amber-50 text-amber-800 border border-amber-200",
    pillActiveClass: "bg-amber-600 text-white border-amber-600",
    description: "Elevated share of failed payment attempts.",
  },
  STUCK_FULFILMENT: {
    key: "STUCK_FULFILMENT",
    label: "Stuck Fulfilment",
    icon: "hourglass_bottom",
    badgeClass: "bg-orange-50 text-orange-800 border border-orange-200",
    pillActiveClass: "bg-orange-600 text-white border-orange-600",
    description: "Paid orders remaining unfulfilled for more than 72 hours.",
  },
  HIGH_REFUND_OR_CANCEL: {
    key: "HIGH_REFUND_OR_CANCEL",
    label: "High Refund / Cancel",
    icon: "assignment_return",
    badgeClass: "bg-purple-50 text-purple-700 border border-purple-200",
    pillActiveClass: "bg-purple-600 text-white border-purple-600",
    description: "Elevated refund or order cancellation rate.",
  },
};

export function mapOverviewChannelToOrderFilter(channel) {
  if (!channel) return "";
  if (channel === "PAYMENT_LINKS") return "PAYMENT_LINK";
  return channel;
}

const CHANNEL_BADGE_MAP = {
  STOREFRONT_WEB: {
    label: "Storefront Web",
    badgeClass: "bg-indigo-50 text-indigo-700 border border-indigo-200",
    icon: "storefront",
  },
  POS: {
    label: "POS",
    badgeClass: "bg-slate-100 text-slate-700 border border-slate-200",
    icon: "point_of_sale",
  },
  PAYMENT_LINK: {
    label: "Payment Links",
    badgeClass: "bg-sky-50 text-sky-700 border border-sky-200",
    icon: "link",
  },
  PAYMENT_LINKS: {
    label: "Payment Links",
    badgeClass: "bg-sky-50 text-sky-700 border border-sky-200",
    icon: "link",
  },
  TELEGRAM_AI: {
    label: "Telegram AI",
    badgeClass: "bg-cyan-50 text-cyan-700 border border-cyan-200",
    icon: "smart_toy",
  },
  WHATSAPP_AI: {
    label: "WhatsApp AI",
    badgeClass: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    icon: "chat",
  },
  EXTERNAL_CHOWDECK: {
    label: "External/Chowdeck",
    badgeClass: "bg-amber-50 text-amber-800 border border-amber-200",
    icon: "delivery_dining",
  },
};

export function getChannelBadgeMeta(channel) {
  const key = String(channel || "").toUpperCase();
  if (CHANNEL_BADGE_MAP[key]) {
    return CHANNEL_BADGE_MAP[key];
  }
  return {
    label: channel || "Unknown",
    badgeClass: "bg-slate-100 text-slate-600 border border-slate-200",
    icon: "shopping_bag",
  };
}

export function getOrderStatusBadgeClass(status) {
  switch (String(status || "").toUpperCase()) {
    case "DELIVERED":
      return "bg-emerald-50 text-emerald-700 border border-emerald-200";
    case "SHIPPED":
    case "IN_TRANSIT":
      return "bg-sky-50 text-sky-700 border border-sky-200";
    case "PROCESSING":
      return "bg-indigo-50 text-indigo-700 border border-indigo-200";
    case "PENDING":
      return "bg-amber-50 text-amber-800 border border-amber-200";
    case "CANCELLED":
    case "FAILED":
    case "ABANDONED":
      return "bg-rose-50 text-rose-700 border border-rose-200";
    case "RETURNED":
    case "PARTIALLY_RETURNED":
      return "bg-purple-50 text-purple-700 border border-purple-200";
    default:
      return "bg-slate-100 text-slate-700 border border-slate-200";
  }
}

export function getPaymentStatusBadgeClass(status) {
  switch (String(status || "").toUpperCase()) {
    case "SUCCESS":
    case "PAID":
      return "bg-emerald-50 text-emerald-700 border border-emerald-200";
    case "PENDING":
    case "PROCESSING":
    case "PARTIALLY_PAID":
      return "bg-amber-50 text-amber-800 border border-amber-200";
    case "FAILED":
    case "ABANDONED":
      return "bg-rose-50 text-rose-700 border border-rose-200";
    case "REFUNDED":
    case "PARTIALLY_REFUNDED":
      return "bg-purple-50 text-purple-700 border border-purple-200";
    default:
      return "bg-slate-100 text-slate-700 border border-slate-200";
  }
}
