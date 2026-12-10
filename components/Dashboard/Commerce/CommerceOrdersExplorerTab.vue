<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import SearchableSelectInput from "~/components/SearchableSelectInput.vue";
import Spinner from "~/components/Spinner.vue";
import EmptyState from "~/components/EmptyState.vue";
import CommerceOrderDetailDrawer from "~/components/Dashboard/Commerce/CommerceOrderDetailDrawer.vue";
import { useCommerceStore } from "~/stores/commerce.store.js";
import { useAdminMerchantsStore } from "~/stores/adminMerchants.store.js";
import { useToastStore } from "~/stores/toast.store.js";
import { formatDate, logger } from "~/utils/helpers.js";
import {
  COMMERCE_CHANNEL_OPTIONS,
  ORDER_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  PAYMENT_GATEWAY_OPTIONS,
  formatCommerceMoney,
  getChannelBadgeMeta,
  getOrderStatusBadgeClass,
  getPaymentStatusBadgeClass,
  mapOverviewChannelToOrderFilter,
} from "~/components/Dashboard/Commerce/commerceFormatters.js";

const route = useRoute();
const router = useRouter();
const commerceStore = useCommerceStore();
const adminMerchantsStore = useAdminMerchantsStore();
const toastStore = useToastStore();

const PAGE_LIMIT = 50;

const filters = reactive({
  search: "",
  tenantId: "",
  status: "",
  paymentStatus: "",
  source: "",
  paymentGateway: "",
  currency: "",
  from: "",
  to: "",
  stuckUnfulfilled: false,
  page: 1,
});

const searchInput = ref("");
let searchDebounceTimer = null;

// Remote-searchable merchant dropdown state
const merchantResults = ref([]);
const merchantSearchLoading = ref(false);
const merchantLabelCache = reactive({});

// Order detail drawer state
const drawerOpen = ref(false);
const selectedOrderId = ref("");

const currencyOptions = computed(() => {
  const list = Array.isArray(commerceStore.availableCurrencies)
    ? commerceStore.availableCurrencies
    : ["NGN"];
  const merged = new Set(list.filter(Boolean));
  if (filters.currency) {
    merged.add(filters.currency);
  }
  return Array.from(merged);
});

const selectedMerchantLabel = computed(() => {
  if (!filters.tenantId) return "";
  if (merchantLabelCache[filters.tenantId]) {
    return merchantLabelCache[filters.tenantId];
  }
  const matchingOrder = (commerceStore.orders || []).find(
    (o) => o?.tenantId === filters.tenantId && o?.storeName,
  );
  if (matchingOrder?.storeName) {
    return matchingOrder.storeName;
  }
  return filters.tenantId;
});

const merchantOptions = computed(() => {
  const options = [
    { label: "All Merchants", value: "" },
    ...(merchantResults.value || []).map((merchant) => {
      const id = merchant.tenantId || merchant.id;
      const name =
        merchant.businessTradingName ||
        merchant.storeName ||
        merchant.name ||
        "Untitled Merchant";
      const slug = merchant.code || merchant.slug || merchant.storeSlug || "";
      const label = slug ? `${name} (${slug})` : name;
      return { label, value: id };
    }),
  ];

  if (filters.tenantId && !options.some((opt) => opt.value === filters.tenantId)) {
    options.splice(1, 0, {
      label: selectedMerchantLabel.value,
      value: filters.tenantId,
    });
  }

  return options;
});

const hasActiveFilters = computed(() => {
  return Boolean(
    filters.search ||
      filters.tenantId ||
      filters.status ||
      filters.paymentStatus ||
      filters.source ||
      filters.paymentGateway ||
      filters.currency ||
      filters.from ||
      filters.to ||
      filters.stuckUnfulfilled,
  );
});

const orders = computed(() => commerceStore.orders || []);
const totalOrders = computed(() => commerceStore.ordersTotal || 0);
const totalPages = computed(() => commerceStore.ordersTotalPages || 0);
const currentPage = computed(() => commerceStore.ordersCurrentPage || filters.page || 1);

const showingRange = computed(() => {
  if (totalOrders.value === 0 || orders.value.length === 0) {
    return { start: 0, end: 0 };
  }
  const start = (currentPage.value - 1) * PAGE_LIMIT + 1;
  const end = Math.min(start + orders.value.length - 1, totalOrders.value);
  return { start, end };
});

function formatEnumLabel(value) {
  if (!value) return "—";
  return String(value)
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getOrderCustomerSubtitle(order) {
  if (!order) return "";
  const customer = order.customer || {};
  const contact = order.contactInformation || {};
  const fullName = [customer.firstName, customer.lastName].filter(Boolean).join(" ").trim();
  return (
    customer.name ||
    fullName ||
    contact.name ||
    contact.email ||
    customer.email ||
    contact.phoneNumber ||
    contact.phone ||
    customer.phoneNumber ||
    ""
  );
}

function cacheMerchants(list = []) {
  for (const m of list) {
    const id = m?.tenantId || m?.id;
    if (!id) continue;
    const name = m.businessTradingName || m.storeName || m.name;
    if (name) {
      merchantLabelCache[id] = name;
    }
  }
}

async function handleMerchantSearch(query = "") {
  merchantSearchLoading.value = true;
  try {
    const results = await adminMerchantsStore.searchMerchants(query, 50);
    merchantResults.value = Array.isArray(results) ? results : [];
    cacheMerchants(merchantResults.value);
  } catch (err) {
    logger.error("Failed to search merchants for orders filter", err);
  } finally {
    merchantSearchLoading.value = false;
  }
}

function getQueryValue(val) {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

function parseFiltersFromQuery(query = {}, { useStoreDefaultDates = false } = {}) {
  const stuckRaw = getQueryValue(query.stuckUnfulfilled);
  const stuckUnfulfilled = stuckRaw === "true" || stuckRaw === true;
  const rawFrom = String(getQueryValue(query.from) || "");
  const rawTo = String(getQueryValue(query.to) || "");

  let from = rawFrom;
  let to = rawTo;
  if (
    useStoreDefaultDates &&
    !rawFrom &&
    !rawTo &&
    !stuckUnfulfilled &&
    !getQueryValue(query.search)
  ) {
    const defaultRange = commerceStore.getCurrentDateRange();
    from = defaultRange.from || "";
    to = defaultRange.to || "";
  }

  return {
    search: String(getQueryValue(query.search) || ""),
    tenantId: String(getQueryValue(query.tenantId) || ""),
    status: String(getQueryValue(query.status) || ""),
    paymentStatus: String(getQueryValue(query.paymentStatus) || ""),
    source: mapOverviewChannelToOrderFilter(
      String(getQueryValue(query.source) || getQueryValue(query.channel) || ""),
    ),
    paymentGateway: String(getQueryValue(query.paymentGateway) || ""),
    currency: String(getQueryValue(query.currency) || ""),
    from,
    to,
    stuckUnfulfilled,
    page: Math.max(1, Number(getQueryValue(query.page)) || 1),
  };
}

function applyParsedFilters(parsed) {
  filters.search = parsed.search;
  filters.tenantId = parsed.tenantId;
  filters.status = parsed.status;
  filters.paymentStatus = parsed.paymentStatus;
  filters.source = parsed.source;
  filters.paymentGateway = parsed.paymentGateway;
  filters.currency = parsed.currency;
  filters.from = parsed.from;
  filters.to = parsed.to;
  filters.stuckUnfulfilled = parsed.stuckUnfulfilled;
  filters.page = parsed.page;
  searchInput.value = parsed.search;
}

function buildUrlQuery() {
  const query = { tab: "orders" };
  if (filters.search) query.search = filters.search;
  if (filters.tenantId) query.tenantId = filters.tenantId;
  if (filters.status) query.status = filters.status;
  if (filters.paymentStatus) query.paymentStatus = filters.paymentStatus;
  if (filters.source) query.source = filters.source;
  if (filters.paymentGateway) query.paymentGateway = filters.paymentGateway;
  if (filters.currency) query.currency = filters.currency;
  if (filters.from) query.from = filters.from;
  if (filters.to) query.to = filters.to;
  if (filters.stuckUnfulfilled) query.stuckUnfulfilled = "true";
  if (filters.page > 1) query.page = String(filters.page);
  return query;
}

function serializeQuery(q = {}) {
  return Object.keys(q)
    .sort()
    .filter((k) => q[k] !== undefined && q[k] !== null && q[k] !== "")
    .map((k) => `${k}=${String(getQueryValue(q[k]))}`)
    .join("&");
}

function buildApiFilters() {
  const apiParams = {
    page: filters.page,
    limit: PAGE_LIMIT,
    includeTestStores: commerceStore.includeTestStores,
  };
  if (filters.search) apiParams.search = filters.search;
  if (filters.tenantId) apiParams.tenantId = filters.tenantId;
  if (filters.status) apiParams.status = filters.status;
  if (filters.paymentStatus) apiParams.paymentStatus = filters.paymentStatus;
  if (filters.source) apiParams.source = filters.source;
  if (filters.paymentGateway) apiParams.paymentGateway = filters.paymentGateway;
  if (filters.currency) apiParams.currency = filters.currency;
  if (filters.from) apiParams.from = filters.from;
  if (filters.to) apiParams.to = filters.to;
  if (filters.stuckUnfulfilled) apiParams.stuckUnfulfilled = true;
  return apiParams;
}

function syncUrlWithFilters() {
  const nextQuery = buildUrlQuery();
  if (serializeQuery(nextQuery) !== serializeQuery(route.query)) {
    router.replace({ query: nextQuery });
  }
}

async function fetchOrdersList() {
  try {
    await commerceStore.fetchOrders(buildApiFilters());
  } catch (err) {
    logger.error("Orders Explorer failed to fetch orders", err);
  }
}

function applyFilterChange({ resetPage = true } = {}) {
  if (resetPage) {
    filters.page = 1;
  }
  syncUrlWithFilters();
  fetchOrdersList();
}

function handleSearchInput() {
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer);
  }
  searchDebounceTimer = setTimeout(() => {
    const trimmed = searchInput.value.trim();
    if (trimmed !== filters.search) {
      filters.search = trimmed;
      applyFilterChange({ resetPage: true });
    }
  }, 350);
}

function clearSearch() {
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer);
  }
  searchInput.value = "";
  if (filters.search) {
    filters.search = "";
    applyFilterChange({ resetPage: true });
  }
}

function handleMerchantChange(nextTenantId) {
  filters.tenantId = nextTenantId || "";
  applyFilterChange({ resetPage: true });
}

function clearMerchantFilter() {
  filters.tenantId = "";
  applyFilterChange({ resetPage: true });
}

function toggleStuckUnfulfilled() {
  filters.stuckUnfulfilled = !filters.stuckUnfulfilled;
  applyFilterChange({ resetPage: true });
}

function resetFilters() {
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer);
  }
  searchInput.value = "";
  filters.search = "";
  filters.tenantId = "";
  filters.status = "";
  filters.paymentStatus = "";
  filters.source = "";
  filters.paymentGateway = "";
  filters.currency = "";
  filters.from = "";
  filters.to = "";
  filters.stuckUnfulfilled = false;
  filters.page = 1;
  syncUrlWithFilters();
  fetchOrdersList();
}

function goToPage(nextPage) {
  if (nextPage < 1 || (totalPages.value > 0 && nextPage > totalPages.value)) return;
  if (nextPage === filters.page || commerceStore.ordersLoading) return;
  filters.page = nextPage;
  syncUrlWithFilters();
  fetchOrdersList();
}

function openOrderDrawer(order) {
  if (!order?.id) return;
  selectedOrderId.value = order.id;
  drawerOpen.value = true;
}

async function handleExportCsv() {
  if (commerceStore.exportingOrdersCsv) return;
  try {
    await commerceStore.exportOrdersCsv(buildApiFilters());
    toastStore.success("Orders exported", "Filtered orders CSV download has started.");
  } catch (err) {
    logger.error("Orders Explorer CSV export failed", err);
  }
}

// Watch external route.query deep-links (e.g., from Overview or Merchant Performance)
watch(
  () => route.query,
  (nextQuery) => {
    if (String(getQueryValue(nextQuery?.tab) || "").toLowerCase() !== "orders") return;
    const parsed = parseFiltersFromQuery(nextQuery, { useStoreDefaultDates: false });
    const isDifferent =
      parsed.search !== filters.search ||
      parsed.tenantId !== filters.tenantId ||
      parsed.status !== filters.status ||
      parsed.paymentStatus !== filters.paymentStatus ||
      parsed.source !== filters.source ||
      parsed.paymentGateway !== filters.paymentGateway ||
      parsed.currency !== filters.currency ||
      parsed.from !== filters.from ||
      parsed.to !== filters.to ||
      parsed.stuckUnfulfilled !== filters.stuckUnfulfilled ||
      parsed.page !== filters.page;

    if (isDifferent) {
      applyParsedFilters(parsed);
      fetchOrdersList();
    }
  },
);

// Sync with global Commerce Hub controls
watch(
  () => commerceStore.includeTestStores,
  () => {
    applyFilterChange({ resetPage: true });
  },
);

watch(
  [() => commerceStore.datePreset, () => commerceStore.customFrom, () => commerceStore.customTo],
  () => {
    const range = commerceStore.getCurrentDateRange();
    if (range.from !== filters.from || range.to !== filters.to) {
      filters.from = range.from || "";
      filters.to = range.to || "";
      applyFilterChange({ resetPage: true });
    }
  },
);

watch(
  () => commerceStore.currency,
  (nextCurrency) => {
    const normalized = nextCurrency || "";
    if (normalized !== filters.currency) {
      filters.currency = normalized;
      applyFilterChange({ resetPage: true });
    }
  },
);

onMounted(() => {
  const initial = parseFiltersFromQuery(route.query, { useStoreDefaultDates: true });
  applyParsedFilters(initial);
  syncUrlWithFilters();
  fetchOrdersList();
  handleMerchantSearch("");
});

onUnmounted(() => {
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer);
  }
});

defineExpose({
  refresh: fetchOrdersList,
});
</script>

<template>
  <div class="space-y-[2rem] text-[1.4rem]">
    <!-- Filter Bar -->
    <section class="bg-white rounded-xl border border-slate-200 p-[1.8rem] space-y-[1.4rem]">
      <!-- Top Row: Search, Merchant Select, Export CSV -->
      <div class="flex flex-col lg:flex-row lg:items-center gap-[1.2rem]">
        <!-- Search Input -->
        <div class="relative flex-1 min-w-[24rem]">
          <span
            class="material-symbols-outlined absolute left-[1.2rem] top-1/2 -translate-y-1/2 text-[2rem] text-slate-400 pointer-events-none"
          >
            search
          </span>
          <input
            v-model="searchInput"
            type="text"
            placeholder="Search order #, customer email or phone..."
            aria-label="Search orders"
            class="w-full h-[4.2rem] pl-[4rem] pr-[3.6rem] rounded-lg border border-slate-300 bg-white text-[1.4rem] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            @input="handleSearchInput"
          >
          <button
            v-if="searchInput"
            type="button"
            class="absolute right-[1rem] top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label="Clear search"
            @click="clearSearch"
          >
            <span class="material-symbols-outlined text-[1.8rem]">close</span>
          </button>
        </div>

        <!-- Remote-Searchable Merchant Select -->
        <div class="w-full lg:w-[28rem]">
          <SearchableSelectInput
            :model-value="filters.tenantId"
            :options="merchantOptions"
            :remote-search="true"
            :loading="merchantSearchLoading"
            placeholder="All Merchants"
            search-placeholder="Search merchant name or slug..."
            input-class="!h-[4.2rem] !text-[1.4rem]"
            @update:model-value="handleMerchantChange"
            @search="handleMerchantSearch"
          />
        </div>

        <!-- Export CSV Button -->
        <button
          type="button"
          :disabled="commerceStore.exportingOrdersCsv"
          class="inline-flex items-center justify-center gap-[0.8rem] h-[4.2rem] px-[1.6rem] rounded-lg bg-slate-900 text-white text-[1.35rem] font-[600] hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          @click="handleExportCsv"
        >
          <span
            v-if="commerceStore.exportingOrdersCsv"
            class="w-[1.6rem] h-[1.6rem] border-2 border-white/30 border-t-white rounded-full animate-spin"
          />
          <span v-else class="material-symbols-outlined text-[1.9rem]">download</span>
          <span>{{ commerceStore.exportingOrdersCsv ? "Exporting..." : "Export CSV" }}</span>
        </button>
      </div>

      <!-- Second Row: Dropdown Filters & Date Range -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-[1rem]">
        <!-- Order Status -->
        <div>
          <label class="block text-[1.15rem] font-[600] text-slate-500 mb-[0.4rem]">
            Order Status
          </label>
          <select
            v-model="filters.status"
            class="w-full h-[3.8rem] px-[1rem] rounded-lg border border-slate-300 bg-white text-[1.35rem] text-slate-800 focus:outline-none focus:border-primary"
            @change="applyFilterChange()"
          >
            <option value="">All Statuses</option>
            <option v-for="opt in ORDER_STATUS_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </div>

        <!-- Payment Status -->
        <div>
          <label class="block text-[1.15rem] font-[600] text-slate-500 mb-[0.4rem]">
            Payment Status
          </label>
          <select
            v-model="filters.paymentStatus"
            class="w-full h-[3.8rem] px-[1rem] rounded-lg border border-slate-300 bg-white text-[1.35rem] text-slate-800 focus:outline-none focus:border-primary"
            @change="applyFilterChange()"
          >
            <option value="">All Payment</option>
            <option v-for="opt in PAYMENT_STATUS_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </div>

        <!-- Channel / Source -->
        <div>
          <label class="block text-[1.15rem] font-[600] text-slate-500 mb-[0.4rem]">
            Channel / Source
          </label>
          <select
            v-model="filters.source"
            class="w-full h-[3.8rem] px-[1rem] rounded-lg border border-slate-300 bg-white text-[1.35rem] text-slate-800 focus:outline-none focus:border-primary"
            @change="applyFilterChange()"
          >
            <option value="">All Channels</option>
            <option v-for="opt in COMMERCE_CHANNEL_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </div>

        <!-- Payment Gateway -->
        <div>
          <label class="block text-[1.15rem] font-[600] text-slate-500 mb-[0.4rem]">
            Gateway
          </label>
          <select
            v-model="filters.paymentGateway"
            class="w-full h-[3.8rem] px-[1rem] rounded-lg border border-slate-300 bg-white text-[1.35rem] text-slate-800 focus:outline-none focus:border-primary"
            @change="applyFilterChange()"
          >
            <option value="">All Gateways</option>
            <option v-for="opt in PAYMENT_GATEWAY_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </div>

        <!-- Currency -->
        <div>
          <label class="block text-[1.15rem] font-[600] text-slate-500 mb-[0.4rem]">
            Currency
          </label>
          <select
            v-model="filters.currency"
            class="w-full h-[3.8rem] px-[1rem] rounded-lg border border-slate-300 bg-white text-[1.35rem] text-slate-800 focus:outline-none focus:border-primary"
            @change="applyFilterChange()"
          >
            <option value="">All Currencies</option>
            <option v-for="code in currencyOptions" :key="code" :value="code">
              {{ code }}
            </option>
          </select>
        </div>

        <!-- From Date -->
        <div>
          <label class="block text-[1.15rem] font-[600] text-slate-500 mb-[0.4rem]">
            From Date
          </label>
          <input
            v-model="filters.from"
            type="date"
            class="w-full h-[3.8rem] px-[1rem] rounded-lg border border-slate-300 bg-white text-[1.3rem] text-slate-800 focus:outline-none focus:border-primary"
            @change="applyFilterChange()"
          >
        </div>

        <!-- To Date -->
        <div>
          <label class="block text-[1.15rem] font-[600] text-slate-500 mb-[0.4rem]">
            To Date
          </label>
          <input
            v-model="filters.to"
            type="date"
            class="w-full h-[3.8rem] px-[1rem] rounded-lg border border-slate-300 bg-white text-[1.3rem] text-slate-800 focus:outline-none focus:border-primary"
            @change="applyFilterChange()"
          >
        </div>
      </div>

      <!-- Third Row: Quick Toggle Pill, Active Merchant Chip, Reset -->
      <div class="flex items-center justify-between gap-[1.2rem] flex-wrap pt-[0.4rem] border-t border-slate-100">
        <div class="flex items-center gap-[1rem] flex-wrap">
          <button
            type="button"
            class="inline-flex items-center gap-[0.6rem] px-[1.2rem] py-[0.6rem] rounded-full text-[1.25rem] font-[600] border transition-colors cursor-pointer"
            :class="
              filters.stuckUnfulfilled
                ? 'bg-orange-600 text-white border-orange-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-orange-50 hover:border-orange-300 hover:text-orange-800'
            "
            @click="toggleStuckUnfulfilled"
          >
            <span class="material-symbols-outlined text-[1.6rem]">hourglass_bottom</span>
            <span>Stuck Unfulfilled (&gt; 72h)</span>
          </button>

          <!-- Selected Merchant Chip (useful when deep-linked) -->
          <span
            v-if="filters.tenantId"
            class="inline-flex items-center gap-[0.6rem] px-[1.1rem] py-[0.5rem] rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-[1.25rem] font-[500]"
          >
            <span class="material-symbols-outlined text-[1.5rem]">storefront</span>
            <span>Merchant: {{ selectedMerchantLabel }}</span>
            <button
              type="button"
              class="ml-[0.2rem] text-indigo-600 hover:text-indigo-900 cursor-pointer flex items-center"
              aria-label="Clear merchant filter"
              @click="clearMerchantFilter"
            >
              <span class="material-symbols-outlined text-[1.5rem]">close</span>
            </button>
          </span>

          <span
            v-if="commerceStore.includeTestStores"
            class="inline-flex items-center gap-[0.5rem] px-[1rem] py-[0.45rem] rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[1.2rem] font-[500]"
          >
            <span class="material-symbols-outlined text-[1.4rem]">science</span>
            <span>Including test stores</span>
          </span>
        </div>

        <button
          v-if="hasActiveFilters"
          type="button"
          class="inline-flex items-center gap-[0.5rem] text-[1.3rem] font-[600] text-slate-600 hover:text-slate-900 cursor-pointer"
          @click="resetFilters"
        >
          <span class="material-symbols-outlined text-[1.7rem]">restart_alt</span>
          <span>Reset filters</span>
        </button>
      </div>
    </section>

    <!-- Paginated Orders Table -->
    <section class="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <!-- Loading State -->
      <div
        v-if="commerceStore.ordersLoading"
        class="flex flex-col items-center justify-center py-[6rem] gap-[1.2rem] text-slate-500"
      >
        <Spinner width="56px" height="56px" />
        <p class="text-[1.4rem]">Loading orders...</p>
      </div>

      <!-- Error State -->
      <div
        v-else-if="commerceStore.ordersError"
        class="p-[4rem] flex flex-col items-center text-center gap-[1.2rem]"
      >
        <span class="material-symbols-outlined text-[3.6rem] text-rose-500">error_outline</span>
        <div>
          <p class="text-[1.6rem] font-[700] text-slate-900">Unable to load orders</p>
          <p class="text-[1.35rem] text-slate-500 mt-[0.4rem]">{{ commerceStore.ordersError }}</p>
        </div>
        <button
          type="button"
          class="px-[1.8rem] py-[0.8rem] rounded-lg bg-primary text-white text-[1.35rem] font-[600] hover:opacity-90 transition-opacity cursor-pointer"
          @click="fetchOrdersList"
        >
          Retry
        </button>
      </div>

      <!-- Empty State -->
      <div v-else-if="orders.length === 0" class="py-[3rem]">
        <EmptyState
          title="No orders found"
          description="No orders match the current filter criteria. Try adjusting your filters or date range."
        />
        <div v-if="hasActiveFilters" class="flex justify-center mt-[0.8rem]">
          <button
            type="button"
            class="px-[1.6rem] py-[0.8rem] rounded-lg border border-slate-300 text-slate-700 text-[1.35rem] font-[600] hover:bg-slate-50 transition-colors cursor-pointer"
            @click="resetFilters"
          >
            Reset filters
          </button>
        </div>
      </div>

      <!-- Table Content -->
      <template v-else>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-[1.2rem] font-[600] text-slate-500 uppercase tracking-wide">
                <th class="px-[1.6rem] py-[1.2rem]">Order #</th>
                <th class="px-[1.4rem] py-[1.2rem]">Merchant</th>
                <th class="px-[1.4rem] py-[1.2rem]">Date</th>
                <th class="px-[1.4rem] py-[1.2rem]">Channel</th>
                <th class="px-[1.4rem] py-[1.2rem]">Order Status</th>
                <th class="px-[1.4rem] py-[1.2rem]">Payment &amp; Gateway</th>
                <th class="px-[1.4rem] py-[1.2rem] text-right">Total / Paid</th>
                <th class="px-[1.6rem] py-[1.2rem]">Fulfilment</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-[1.35rem]">
              <tr
                v-for="order in orders"
                :key="order.id || order.orderNumber"
                class="hover:bg-slate-50/90 transition-colors cursor-pointer"
                @click="openOrderDrawer(order)"
              >
                <!-- Order # -->
                <td class="px-[1.6rem] py-[1.3rem] whitespace-nowrap">
                  <p class="font-[700] text-slate-900 font-mono text-[1.3rem]">
                    {{ order.orderNumber || order.id }}
                  </p>
                  <p
                    v-if="getOrderCustomerSubtitle(order)"
                    class="text-[1.2rem] text-slate-500 mt-[0.2rem] max-w-[20rem] truncate"
                  >
                    {{ getOrderCustomerSubtitle(order) }}
                  </p>
                </td>

                <!-- Merchant -->
                <td class="px-[1.4rem] py-[1.3rem]">
                  <NuxtLink
                    v-if="order.tenantId"
                    :to="`/dashboard/merchants/${encodeURIComponent(order.tenantId)}`"
                    class="font-[600] text-primary hover:underline block max-w-[20rem] truncate"
                    @click.stop
                  >
                    {{ order.storeName || order.tenantId }}
                  </NuxtLink>
                  <span v-else class="text-slate-500">—</span>
                  <p
                    v-if="order.storeSlug"
                    class="text-[1.2rem] text-slate-400 mt-[0.2rem] max-w-[20rem] truncate"
                  >
                    {{ order.storeSlug }}
                  </p>
                </td>

                <!-- Date -->
                <td class="px-[1.4rem] py-[1.3rem] whitespace-nowrap text-slate-600 text-[1.3rem]">
                  {{ formatDate(order.orderDate || order.createdAt, "datetime") }}
                </td>

                <!-- Channel -->
                <td class="px-[1.4rem] py-[1.3rem] whitespace-nowrap">
                  <span
                    class="inline-flex items-center gap-[0.5rem] px-[0.9rem] py-[0.3rem] rounded-full text-[1.2rem] font-[600]"
                    :class="getChannelBadgeMeta(order.channel || order.source).badgeClass"
                  >
                    <span class="material-symbols-outlined text-[1.45rem]">
                      {{ getChannelBadgeMeta(order.channel || order.source).icon }}
                    </span>
                    <span>{{ getChannelBadgeMeta(order.channel || order.source).label }}</span>
                  </span>
                </td>

                <!-- Order Status -->
                <td class="px-[1.4rem] py-[1.3rem] whitespace-nowrap">
                  <span
                    class="inline-flex items-center px-[0.9rem] py-[0.3rem] rounded-full text-[1.2rem] font-[600]"
                    :class="getOrderStatusBadgeClass(order.status)"
                  >
                    {{ formatEnumLabel(order.status) }}
                  </span>
                </td>

                <!-- Payment Status & Gateway -->
                <td class="px-[1.4rem] py-[1.3rem] whitespace-nowrap">
                  <span
                    class="inline-flex items-center px-[0.9rem] py-[0.3rem] rounded-full text-[1.2rem] font-[600]"
                    :class="getPaymentStatusBadgeClass(order.paymentStatus)"
                  >
                    {{ formatEnumLabel(order.paymentStatus) }}
                  </span>
                  <p v-if="order.paymentGateway" class="text-[1.2rem] text-slate-500 mt-[0.3rem]">
                    {{ formatEnumLabel(order.paymentGateway) }}
                  </p>
                </td>

                <!-- Total / Amount Paid -->
                <td class="px-[1.4rem] py-[1.3rem] whitespace-nowrap text-right">
                  <p class="font-[700] text-slate-900">
                    {{ formatCommerceMoney(order.totalPrice, order.currency) }}
                  </p>
                  <p class="text-[1.2rem] text-slate-500 mt-[0.2rem]">
                    Paid: {{ formatCommerceMoney(order.amountPaid, order.currency) }}
                  </p>
                </td>

                <!-- Fulfilment Status -->
                <td class="px-[1.6rem] py-[1.3rem] whitespace-nowrap">
                  <span
                    class="inline-flex items-center px-[0.9rem] py-[0.3rem] rounded-full text-[1.2rem] font-[600]"
                    :class="getOrderStatusBadgeClass(order.fulfillmentStatus || order.status)"
                  >
                    {{ formatEnumLabel(order.fulfillmentStatus || order.status) }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination Bar -->
        <div class="px-[1.8rem] py-[1.4rem] border-t border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-[1.2rem]">
          <p class="text-[1.3rem] text-slate-600">
            Showing
            <span class="font-[600] text-slate-900">{{ showingRange.start }}</span>–<span class="font-[600] text-slate-900">{{ showingRange.end }}</span>
            of
            <span class="font-[600] text-slate-900">{{ totalOrders.toLocaleString() }}</span>
            orders
            <span v-if="totalPages > 0" class="text-slate-400">
              (Page {{ currentPage }} of {{ totalPages }})
            </span>
          </p>

          <div class="flex items-center gap-[0.8rem]">
            <button
              type="button"
              :disabled="currentPage <= 1 || commerceStore.ordersLoading"
              class="inline-flex items-center gap-[0.4rem] px-[1.2rem] py-[0.65rem] rounded-lg border border-slate-300 bg-white text-[1.3rem] font-[600] text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
              @click="goToPage(currentPage - 1)"
            >
              <span class="material-symbols-outlined text-[1.7rem]">chevron_left</span>
              <span>Previous</span>
            </button>
            <button
              type="button"
              :disabled="currentPage >= totalPages || totalPages <= 1 || commerceStore.ordersLoading"
              class="inline-flex items-center gap-[0.4rem] px-[1.2rem] py-[0.65rem] rounded-lg border border-slate-300 bg-white text-[1.3rem] font-[600] text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
              @click="goToPage(currentPage + 1)"
            >
              <span>Next</span>
              <span class="material-symbols-outlined text-[1.7rem]">chevron_right</span>
            </button>
          </div>
        </div>
      </template>
    </section>

    <!-- Order Detail Slide-Over Drawer -->
    <CommerceOrderDetailDrawer
      :open="drawerOpen"
      :order-id="selectedOrderId"
      @update:open="drawerOpen = $event"
    />
  </div>
</template>
