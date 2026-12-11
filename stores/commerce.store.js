import { defineStore } from "pinia";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";
import { logger } from "~/utils/helpers.js";

const PRESET_DAY_SPANS = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
};

function toUtcDateString(date) {
  return date.toISOString().slice(0, 10);
}

/**
 * Returns { from, to } in UTC yyyy-MM-dd format for a given preset or custom range.
 * 7d = today - 6 days to today, 30d = today - 29 days to today, 90d = today - 89 days to today.
 */
export function getDateRangeParams(preset = "30d", customFrom = "", customTo = "") {
  if (preset === "custom") {
    const range = {};
    if (customFrom) range.from = customFrom;
    if (customTo) range.to = customTo;
    return range;
  }

  const days = PRESET_DAY_SPANS[preset] || PRESET_DAY_SPANS["30d"];
  const now = new Date();
  const toDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const fromDate = new Date(toDate);
  fromDate.setUTCDate(fromDate.getUTCDate() - (days - 1));

  return {
    from: toUtcDateString(fromDate),
    to: toUtcDateString(toDate),
  };
}

function cleanQueryParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ""),
  );
}

export const useCommerceStore = defineStore("commerceStore", () => {
  const { get } = useApiService();

  // Global filter state shared across Overview, Watchlist, and synced with Orders Explorer
  const datePreset = ref("30d"); // "7d" | "30d" | "90d" | "custom"
  const customFrom = ref("");
  const customTo = ref("");
  const currency = ref("NGN");
  const availableCurrencies = ref(["NGN"]);
  const includeTestStores = ref(false);

  // Overview state
  const overview = ref(null);
  const overviewLoading = ref(false);
  const overviewError = ref("");

  // Watchlist state
  const watchlist = ref(null);
  const watchlistLoading = ref(false);
  const watchlistError = ref("");

  // Orders Explorer state
  const orders = ref([]);
  const ordersTotal = ref(0);
  const ordersTotalPages = ref(0);
  const ordersCurrentPage = ref(1); // 1-based for UI
  const ordersLoading = ref(false);
  const ordersError = ref("");

  // Order detail drawer state
  const orderDetail = ref(null);
  const orderDetailLoading = ref(false);
  const orderDetailError = ref("");
  let orderDetailRequestSeq = 0;

  // CSV export state
  const exportingOrdersCsv = ref(false);

  // Single-merchant performance state
  const merchantPerformance = ref(null);
  const merchantPerformanceLoading = ref(false);
  const merchantPerformanceError = ref("");

  function getCurrentDateRange() {
    return getDateRangeParams(datePreset.value, customFrom.value, customTo.value);
  }

  function setDatePreset(preset) {
    datePreset.value = preset;
  }

  function setCustomDateRange(from, to) {
    datePreset.value = "custom";
    customFrom.value = from || "";
    customTo.value = to || "";
  }

  function setCurrency(nextCurrency) {
    currency.value = nextCurrency || "NGN";
  }

  function setIncludeTestStores(value) {
    includeTestStores.value = Boolean(value);
  }

  function mergeAvailableCurrencies(currencies) {
    const incoming = Array.isArray(currencies) ? currencies.filter(Boolean) : [];
    const merged = Array.from(new Set([...incoming, currency.value || "NGN"]));
    availableCurrencies.value = merged.length > 0 ? merged : ["NGN"];
  }

  async function fetchOverview(overrides = {}) {
    overviewLoading.value = true;
    overviewError.value = "";
    try {
      const range = getCurrentDateRange();
      const params = cleanQueryParams({
        from: range.from,
        to: range.to,
        currency: currency.value,
        includeTestStores: includeTestStores.value,
        ...overrides,
      });

      const response = await get(endpoints.admin.commerce.overview, params, { forceMode: "live" });
      const data = response?.data || null;
      overview.value = data;
      if (data?.availableCurrencies) {
        mergeAvailableCurrencies(data.availableCurrencies);
      }
      return data;
    } catch (err) {
      logger.error("Failed to fetch commerce overview", err);
      overviewError.value = err?.data?.message || "Unable to load commerce overview.";
      throw err;
    } finally {
      overviewLoading.value = false;
    }
  }

  async function fetchWatchlist({ signal, page = 1, size = 20, ...overrides } = {}) {
    watchlistLoading.value = true;
    watchlistError.value = "";
    try {
      const range = getCurrentDateRange();
      const params = cleanQueryParams({
        from: range.from,
        to: range.to,
        currency: currency.value,
        includeTestStores: includeTestStores.value,
        signal,
        page, // 1-based for /v1/admin/commerce/watchlist
        size,
        ...overrides,
      });

      const response = await get(endpoints.admin.commerce.watchlist, params, { forceMode: "live" });
      const data = response?.data || null;
      watchlist.value = data;
      return data;
    } catch (err) {
      logger.error("Failed to fetch commerce watchlist", err);
      watchlistError.value = err?.data?.message || "Unable to load merchant watchlist.";
      throw err;
    } finally {
      watchlistLoading.value = false;
    }
  }

  /**
   * Fetches paginated orders from GET /v1/admin/orders.
   * Accepts a 1-based `page` from UI (defaults to 1) and converts to 0-based `page` for the API.
   */
  async function fetchOrders(filters = {}) {
    ordersLoading.value = true;
    ordersError.value = "";
    try {
      const {
        page = 1,
        limit = 50,
        includeTestStores: includeTestOverride,
        ...rest
      } = filters;

      const uiPage = Math.max(1, Number(page) || 1);
      const apiPage = Math.max(0, uiPage - 1);

      const params = cleanQueryParams({
        page: apiPage,
        limit,
        includeTestStores:
          includeTestOverride !== undefined ? includeTestOverride : includeTestStores.value,
        ...rest,
      });

      const response = await get(endpoints.admin.orders.list, params, { forceMode: "live" });
      const data = response?.data || {};

      orders.value = Array.isArray(data.orders) ? data.orders : [];
      ordersTotal.value = Number(data.total ?? 0);
      ordersTotalPages.value = Number(data.totalPages ?? 0);
      ordersCurrentPage.value = Number(data.currentPage ?? uiPage);

      return data;
    } catch (err) {
      logger.error("Failed to fetch admin orders", err);
      ordersError.value = err?.data?.message || "Unable to load orders.";
      throw err;
    } finally {
      ordersLoading.value = false;
    }
  }

  async function fetchOrderDetail(orderId) {
    const requestId = ++orderDetailRequestSeq;
    orderDetailLoading.value = true;
    orderDetailError.value = "";
    try {
      const url = endpoints.admin.orders.detail.replace(":id", encodeURIComponent(orderId));
      const response = await get(url, {}, { forceMode: "live" });
      if (requestId !== orderDetailRequestSeq) return null;
      orderDetail.value = response?.data || null;
      return orderDetail.value;
    } catch (err) {
      if (requestId !== orderDetailRequestSeq) return null;
      logger.error("Failed to fetch admin order detail", err);
      orderDetailError.value = err?.data?.message || "Unable to load order details.";
      throw err;
    } finally {
      if (requestId === orderDetailRequestSeq) {
        orderDetailLoading.value = false;
      }
    }
  }

  async function exportOrdersCsv(filters = {}) {
    exportingOrdersCsv.value = true;
    try {
      const { includeTestStores: includeTestOverride, ...rest } = filters;
      delete rest.page;
      delete rest.limit;

      const params = cleanQueryParams({
        includeTestStores:
          includeTestOverride !== undefined ? includeTestOverride : includeTestStores.value,
        ...rest,
      });

      const csvContent = await get(endpoints.admin.orders.export, params, {
        forceMode: "live",
        responseType: "text",
        headers: { Accept: "text/csv" },
      });

      if (import.meta.client && typeof document !== "undefined") {
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", `admin-orders-${toUtcDateString(new Date())}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }

      return csvContent;
    } catch (err) {
      logger.error("Failed to export admin orders CSV", err);
      throw err;
    } finally {
      exportingOrdersCsv.value = false;
    }
  }

  async function fetchMerchantPerformance(tenantId, { from, to, currency: currencyOverride } = {}) {
    merchantPerformanceLoading.value = true;
    merchantPerformanceError.value = "";
    try {
      const url = endpoints.admin.commerce.merchantDetail.replace(
        ":tenantId",
        encodeURIComponent(tenantId),
      );
      const params = cleanQueryParams({
        from,
        to,
        currency: currencyOverride,
      });

      const response = await get(url, params, { forceMode: "live" });
      merchantPerformance.value = response?.data || null;
      return merchantPerformance.value;
    } catch (err) {
      logger.error("Failed to fetch merchant commerce performance", err);
      merchantPerformanceError.value =
        err?.data?.message || "Unable to load merchant performance.";
      throw err;
    } finally {
      merchantPerformanceLoading.value = false;
    }
  }

  return {
    // Global filter state
    datePreset,
    customFrom,
    customTo,
    currency,
    availableCurrencies,
    includeTestStores,
    getDateRangeParams,
    getCurrentDateRange,
    setDatePreset,
    setCustomDateRange,
    setCurrency,
    setIncludeTestStores,

    // Overview
    overview,
    overviewLoading,
    overviewError,
    fetchOverview,

    // Watchlist
    watchlist,
    watchlistLoading,
    watchlistError,
    fetchWatchlist,

    // Orders Explorer
    orders,
    ordersTotal,
    ordersTotalPages,
    ordersCurrentPage,
    ordersLoading,
    ordersError,
    fetchOrders,

    // Order Detail
    orderDetail,
    orderDetailLoading,
    orderDetailError,
    fetchOrderDetail,

    // CSV Export
    exportingOrdersCsv,
    exportOrdersCsv,

    // Merchant Performance
    merchantPerformance,
    merchantPerformanceLoading,
    merchantPerformanceError,
    fetchMerchantPerformance,
  };
});
