<script setup>
import { ref, computed, watch, onMounted } from "vue";
import { useCommerceStore, getDateRangeParams } from "~/stores/commerce.store.js";
import { formatDate } from "~/utils/helpers.js";
import CommerceTrendChart from "~/components/Dashboard/Commerce/CommerceTrendChart.vue";
import {
  formatCommerceMoney,
  formatPercent,
  formatDelta,
  WATCHLIST_SIGNAL_META,
  mapOverviewChannelToOrderFilter,
  getChannelBadgeMeta,
  getOrderStatusBadgeClass,
  getPaymentStatusBadgeClass,
} from "~/components/Dashboard/Commerce/commerceFormatters.js";

const props = defineProps({
  tenantId: {
    type: String,
    required: true,
  },
});

const commerceStore = useCommerceStore();

const DATE_PRESETS = [
  { value: "7d", label: "7d" },
  { value: "30d", label: "30d" },
  { value: "90d", label: "90d" },
  { value: "custom", label: "Custom" },
];

const initialRange = getDateRangeParams("30d");
const datePreset = ref("30d");
const customFrom = ref(initialRange.from || "");
const customTo = ref(initialRange.to || "");
const selectedCurrency = ref("");

const loading = computed(() => commerceStore.merchantPerformanceLoading);
const error = computed(() => commerceStore.merchantPerformanceError);

const performance = computed(() => {
  const data = commerceStore.merchantPerformance;
  if (!data) return null;
  if (data.tenantId && String(data.tenantId) !== String(props.tenantId)) {
    return null;
  }
  return data;
});

const activeCurrency = computed(
  () => selectedCurrency.value || performance.value?.currency || "NGN",
);

const availableCurrencies = computed(() => {
  const list = performance.value?.availableCurrencies;
  if (!Array.isArray(list)) return [];
  return Array.from(new Set(list.filter(Boolean)));
});

const watchlistSignals = computed(() => performance.value?.watchlistSignals || []);
const kpis = computed(() => performance.value?.kpis || {});
const channelBreakdown = computed(() => performance.value?.channelBreakdown || []);
const paymentStatusBuckets = computed(
  () => performance.value?.paymentHealth?.statusBuckets || [],
);
const paymentGateways = computed(
  () => performance.value?.paymentHealth?.gatewayBreakdown || [],
);
const fulfilmentPipeline = computed(
  () => performance.value?.fulfilmentPipeline || {},
);
const bookingsSummary = computed(() => performance.value?.bookingsSummary || {});
const recentOrders = computed(() => performance.value?.recentOrders || []);

const stuckOrdersCount = computed(() =>
  Number(fulfilmentPipeline.value?.stuckUnfulfilledPaidOrders || 0),
);

const allMerchantOrdersLink = computed(
  () => `/dashboard/commerce?tab=orders&tenantId=${encodeURIComponent(props.tenantId)}`,
);

const stuckOrdersLink = computed(
  () =>
    `/dashboard/commerce?tab=orders&tenantId=${encodeURIComponent(props.tenantId)}&stuckUnfulfilled=true`,
);

function getChannelOrdersLink(channel) {
  const mapped = mapOverviewChannelToOrderFilter(channel);
  const query = new URLSearchParams({
    tab: "orders",
    tenantId: props.tenantId,
  });
  if (mapped) {
    query.set("channel", mapped);
  }
  return `/dashboard/commerce?${query.toString()}`;
}

function getOrderExplorerLink(orderNumber) {
  const query = new URLSearchParams({
    tab: "orders",
    tenantId: props.tenantId,
  });
  if (orderNumber) {
    query.set("search", orderNumber);
  }
  return `/dashboard/commerce?${query.toString()}`;
}

function getSignalMeta(signalKey) {
  return (
    WATCHLIST_SIGNAL_META[signalKey] || {
      key: signalKey,
      label: signalKey || "Flagged Signal",
      icon: "warning",
      badgeClass: "bg-amber-50 text-amber-800 border border-amber-200",
      description: "Store triggered a watchlist alert for this period.",
    }
  );
}

function deltaPillClass(delta, { invertColors = false } = {}) {
  if (delta.isNeutral) {
    return "bg-slate-100 text-slate-600";
  }
  const isGood = invertColors ? delta.isNegative : delta.isPositive;
  return isGood
    ? "bg-emerald-50 text-emerald-700"
    : "bg-rose-50 text-rose-700";
}

function formatStatusLabel(value) {
  if (!value) return "—";
  return String(value)
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

async function loadPerformance() {
  if (!props.tenantId) return;
  const range = getDateRangeParams(datePreset.value, customFrom.value, customTo.value);
  try {
    const data = await commerceStore.fetchMerchantPerformance(props.tenantId, {
      from: range.from,
      to: range.to,
      currency: selectedCurrency.value || undefined,
    });
    if (data?.currency && !selectedCurrency.value) {
      selectedCurrency.value = data.currency;
    }
  } catch {
    // Error is stored in commerceStore.merchantPerformanceError and logged in the store.
  }
}

function selectPreset(preset) {
  if (datePreset.value === preset && preset !== "custom") return;
  datePreset.value = preset;
  if (preset === "custom") {
    if (!customFrom.value || !customTo.value) {
      const fallback = getDateRangeParams("30d");
      customFrom.value = fallback.from || "";
      customTo.value = fallback.to || "";
    }
    return;
  }
  loadPerformance();
}

function applyCustomRange() {
  if (!customFrom.value && !customTo.value) return;
  if (customFrom.value && customTo.value && customFrom.value > customTo.value) return;
  datePreset.value = "custom";
  loadPerformance();
}

function handleCurrencyChange(event) {
  selectedCurrency.value = event.target.value;
  loadPerformance();
}

const paidRevenueDelta = computed(() =>
  formatDelta(kpis.value.paidRevenueDeltaPercent),
);
const paidOrdersDelta = computed(() =>
  formatDelta(kpis.value.paidOrdersDeltaPercent),
);
const conversionDelta = computed(() =>
  formatDelta(kpis.value.paymentConversionRateDeltaPercent),
);
const aovDelta = computed(() =>
  formatDelta(kpis.value.averageOrderValueDeltaPercent),
);
const refundedDelta = computed(() =>
  formatDelta(performance.value?.refundedAmountDeltaPercent),
);

const fulfilmentStages = computed(() => [
  {
    key: "pending",
    label: "Pending",
    count: Number(fulfilmentPipeline.value?.pending || 0),
    class: "bg-amber-50 text-amber-800 border-amber-200",
  },
  {
    key: "processing",
    label: "Processing",
    count: Number(fulfilmentPipeline.value?.processing || 0),
    class: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  {
    key: "shipped",
    label: "Shipped",
    count: Number(fulfilmentPipeline.value?.shipped || 0),
    class: "bg-sky-50 text-sky-700 border-sky-200",
  },
  {
    key: "delivered",
    label: "Delivered",
    count: Number(fulfilmentPipeline.value?.delivered || 0),
    class: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    key: "cancelled",
    label: "Cancelled",
    count: Number(fulfilmentPipeline.value?.cancelled || 0),
    class: "bg-rose-50 text-rose-700 border-rose-200",
  },
]);

onMounted(() => {
  loadPerformance();
});

watch(
  () => props.tenantId,
  (nextId, prevId) => {
    if (nextId && nextId !== prevId) {
      selectedCurrency.value = "";
      loadPerformance();
    }
  },
);
</script>

<template>
  <div class="space-y-[1.6rem] text-[1.4rem]">
    <!-- Controls Toolbar -->
    <div
      class="flex flex-wrap items-center justify-between gap-[1.2rem] rounded-xl border border-slate-200 bg-white p-[1.6rem] shadow-sm"
    >
      <div class="flex flex-wrap items-center gap-[0.8rem]">
        <div
          class="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-[0.3rem]"
          role="group"
          aria-label="Date range"
        >
          <button
            v-for="preset in DATE_PRESETS"
            :key="preset.value"
            type="button"
            :class="[
              'rounded-md px-[1.2rem] py-[0.55rem] text-[1.3rem] font-[600] transition-colors cursor-pointer',
              datePreset === preset.value
                ? 'bg-primary text-white shadow-sm'
                : 'text-slate-600 hover:bg-white hover:text-slate-900',
            ]"
            @click="selectPreset(preset.value)"
          >
            {{ preset.label }}
          </button>
        </div>

        <div
          v-if="datePreset === 'custom'"
          class="flex flex-wrap items-center gap-[0.8rem]"
        >
          <input
            v-model="customFrom"
            type="date"
            :max="customTo || undefined"
            aria-label="From date"
            class="rounded-lg border border-slate-300 bg-white px-[1rem] py-[0.55rem] text-[1.3rem] text-slate-800 focus:border-primary focus:outline-none"
          >
          <span class="text-[1.25rem] text-slate-400">to</span>
          <input
            v-model="customTo"
            type="date"
            :min="customFrom || undefined"
            aria-label="To date"
            class="rounded-lg border border-slate-300 bg-white px-[1rem] py-[0.55rem] text-[1.3rem] text-slate-800 focus:border-primary focus:outline-none"
          >
          <button
            type="button"
            :disabled="loading || (!customFrom && !customTo) || Boolean(customFrom && customTo && customFrom > customTo)"
            class="rounded-lg bg-slate-900 px-[1.2rem] py-[0.6rem] text-[1.3rem] font-[600] text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            @click="applyCustomRange"
          >
            Apply
          </button>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-[1rem]">
        <div
          v-if="availableCurrencies.length > 1"
          class="flex items-center gap-[0.6rem]"
        >
          <label
            for="merchant-perf-currency"
            class="text-[1.25rem] font-[600] text-slate-500"
          >
            Currency
          </label>
          <select
            id="merchant-perf-currency"
            :value="activeCurrency"
            class="rounded-lg border border-slate-300 bg-white px-[1rem] py-[0.55rem] text-[1.3rem] font-[600] text-slate-800 focus:border-primary focus:outline-none"
            @change="handleCurrencyChange"
          >
            <option
              v-for="curr in availableCurrencies"
              :key="curr"
              :value="curr"
            >
              {{ curr }}
            </option>
          </select>
        </div>

        <button
          type="button"
          :disabled="loading"
          class="inline-flex items-center gap-[0.5rem] rounded-lg border border-slate-300 bg-white px-[1.2rem] py-[0.6rem] text-[1.3rem] font-[600] text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          @click="loadPerformance"
        >
          <span
            :class="[
              'material-symbols-outlined text-[1.7rem]',
              loading ? 'animate-spin text-primary' : '',
            ]"
          >
            refresh
          </span>
          Refresh
        </button>
      </div>
    </div>

    <!-- Initial Loading State -->
    <div
      v-if="loading && !performance"
      class="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white py-[6rem] text-slate-500 shadow-sm"
    >
      <span class="material-symbols-outlined animate-spin text-[3.2rem] text-primary mb-[1rem]">
        progress_activity
      </span>
      <p class="text-[1.45rem] font-[600] text-slate-700">Loading merchant performance…</p>
      <p class="mt-[0.3rem] text-[1.25rem] text-slate-400">
        Fetching revenue, orders, fulfilment, and watchlist signals
      </p>
    </div>

    <!-- Full Error State -->
    <div
      v-else-if="error && !performance"
      class="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 px-[2rem] py-[4.8rem] text-center shadow-sm"
    >
      <span class="material-symbols-outlined text-[3.6rem] text-rose-500 mb-[0.8rem]">
        error_outline
      </span>
      <p class="text-[1.6rem] font-[700] text-rose-900">Unable to load merchant performance</p>
      <p class="mt-[0.4rem] max-w-[46rem] text-[1.35rem] text-rose-700">{{ error }}</p>
      <button
        type="button"
        class="mt-[1.6rem] inline-flex items-center gap-[0.5rem] rounded-lg bg-rose-600 px-[1.6rem] py-[0.8rem] text-[1.35rem] font-[700] text-white transition-colors hover:bg-rose-700 cursor-pointer"
        @click="loadPerformance"
      >
        <span class="material-symbols-outlined text-[1.7rem]">refresh</span>
        Retry
      </button>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="!performance"
      class="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white py-[5.5rem] text-center text-slate-500 shadow-sm"
    >
      <span class="material-symbols-outlined text-[3.8rem] text-slate-300 mb-[0.8rem]">
        monitoring
      </span>
      <p class="text-[1.6rem] font-[700] text-slate-700">No performance data available</p>
      <p class="mt-[0.4rem] text-[1.3rem] text-slate-500">
        This store has no recorded commerce metrics for the selected window.
      </p>
    </div>

    <!-- Performance Content -->
    <template v-else>
      <!-- Inline Refresh Error Banner -->
      <div
        v-if="error"
        class="flex flex-wrap items-center justify-between gap-[1rem] rounded-xl border border-rose-200 bg-rose-50 px-[1.6rem] py-[1.2rem] text-rose-800"
      >
        <div class="flex items-center gap-[0.8rem]">
          <span class="material-symbols-outlined text-[2rem] text-rose-600">error</span>
          <span class="text-[1.35rem] font-[600]">{{ error }}</span>
        </div>
        <button
          type="button"
          class="rounded-md bg-rose-600 px-[1.2rem] py-[0.5rem] text-[1.25rem] font-[700] text-white hover:bg-rose-700 cursor-pointer"
          @click="loadPerformance"
        >
          Retry
        </button>
      </div>

      <!-- Active Watchlist Signal Alerts Banner -->
      <div
        v-if="watchlistSignals.length > 0"
        class="rounded-xl border border-rose-200 bg-rose-50/80 p-[1.8rem] shadow-sm"
      >
        <div class="flex items-start gap-[1rem]">
          <span class="material-symbols-outlined mt-[0.1rem] text-[2.4rem] text-rose-600 shrink-0">
            notification_important
          </span>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-[0.8rem]">
              <h2 class="text-[1.6rem] font-[700] text-rose-950">
                Active Watchlist Alerts ({{ watchlistSignals.length }})
              </h2>
              <span class="rounded-full bg-rose-100 px-[0.9rem] py-[0.2rem] text-[1.15rem] font-[700] text-rose-700">
                Attention Required
              </span>
            </div>
            <p class="mt-[0.3rem] text-[1.3rem] text-rose-800/90">
              This store triggered risk or operational signals during the selected date range.
            </p>
            <div class="mt-[1.2rem] grid grid-cols-1 md:grid-cols-2 gap-[1rem]">
              <div
                v-for="(item, idx) in watchlistSignals"
                :key="`${item.signal}-${idx}`"
                class="flex items-start gap-[1rem] rounded-lg border border-rose-200/80 bg-white p-[1.2rem]"
              >
                <span
                  :class="[
                    'inline-flex shrink-0 items-center gap-[0.4rem] rounded-full px-[0.9rem] py-[0.3rem] text-[1.2rem] font-[700]',
                    getSignalMeta(item.signal).badgeClass,
                  ]"
                >
                  <span class="material-symbols-outlined text-[1.5rem]">
                    {{ getSignalMeta(item.signal).icon }}
                  </span>
                  {{ getSignalMeta(item.signal).label }}
                </span>
                <p class="text-[1.3rem] text-slate-700 leading-snug">
                  {{ item.reason || getSignalMeta(item.signal).description }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Single-Store KPI Row -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-[1.4rem]">
        <!-- Paid Revenue -->
        <div class="rounded-xl border border-slate-200 bg-white p-[1.8rem] shadow-sm">
          <div class="flex items-center justify-between gap-[0.6rem]">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-slate-500">
              Paid Revenue
            </p>
            <span
              :class="[
                'inline-flex items-center rounded-full px-[0.8rem] py-[0.2rem] text-[1.15rem] font-[700]',
                deltaPillClass(paidRevenueDelta),
              ]"
            >
              {{ paidRevenueDelta.label }}
            </span>
          </div>
          <p class="mt-[0.8rem] text-[2.2rem] font-[700] text-slate-900 tabular-nums">
            {{ formatCommerceMoney(kpis.paidRevenue, activeCurrency) }}
          </p>
          <p class="mt-[0.5rem] text-[1.25rem] text-slate-500">
            Booked Sales:
            <span class="font-[600] text-slate-700 tabular-nums">
              {{ formatCommerceMoney(kpis.bookedSales, activeCurrency) }}
            </span>
          </p>
        </div>

        <!-- Paid / Total Orders -->
        <div class="rounded-xl border border-slate-200 bg-white p-[1.8rem] shadow-sm">
          <div class="flex items-center justify-between gap-[0.6rem]">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-slate-500">
              Paid / Total Orders
            </p>
            <span
              :class="[
                'inline-flex items-center rounded-full px-[0.8rem] py-[0.2rem] text-[1.15rem] font-[700]',
                deltaPillClass(paidOrdersDelta),
              ]"
            >
              {{ paidOrdersDelta.label }}
            </span>
          </div>
          <p class="mt-[0.8rem] text-[2.2rem] font-[700] text-slate-900 tabular-nums">
            {{ Number(kpis.paidOrders || 0).toLocaleString() }}
            <span class="text-[1.5rem] font-[500] text-slate-400">
              / {{ Number(kpis.totalOrders || 0).toLocaleString() }}
            </span>
          </p>
          <p class="mt-[0.5rem] text-[1.25rem] text-slate-500">
            Paid orders vs all orders created
          </p>
        </div>

        <!-- Payment Conversion Rate -->
        <div class="rounded-xl border border-slate-200 bg-white p-[1.8rem] shadow-sm">
          <div class="flex items-center justify-between gap-[0.6rem]">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-slate-500">
              Payment Conversion
            </p>
            <span
              :class="[
                'inline-flex items-center rounded-full px-[0.8rem] py-[0.2rem] text-[1.15rem] font-[700]',
                deltaPillClass(conversionDelta),
              ]"
            >
              {{ conversionDelta.label }}
            </span>
          </div>
          <p class="mt-[0.8rem] text-[2.2rem] font-[700] text-slate-900 tabular-nums">
            {{ formatPercent(kpis.paymentConversionRate) }}
          </p>
          <p class="mt-[0.5rem] text-[1.25rem] text-slate-500">
            Share of orders successfully paid
          </p>
        </div>

        <!-- Average Order Value -->
        <div class="rounded-xl border border-slate-200 bg-white p-[1.8rem] shadow-sm">
          <div class="flex items-center justify-between gap-[0.6rem]">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-slate-500">
              Avg Order Value
            </p>
            <span
              :class="[
                'inline-flex items-center rounded-full px-[0.8rem] py-[0.2rem] text-[1.15rem] font-[700]',
                deltaPillClass(aovDelta),
              ]"
            >
              {{ aovDelta.label }}
            </span>
          </div>
          <p class="mt-[0.8rem] text-[2.2rem] font-[700] text-slate-900 tabular-nums">
            {{ formatCommerceMoney(kpis.averageOrderValue, activeCurrency) }}
          </p>
          <p class="mt-[0.5rem] text-[1.25rem] text-slate-500">
            Average paid order value
          </p>
        </div>

        <!-- Refunded Amount -->
        <div class="rounded-xl border border-slate-200 bg-white p-[1.8rem] shadow-sm">
          <div class="flex items-center justify-between gap-[0.6rem]">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-slate-500">
              Refunded Amount
            </p>
            <span
              :class="[
                'inline-flex items-center rounded-full px-[0.8rem] py-[0.2rem] text-[1.15rem] font-[700]',
                deltaPillClass(refundedDelta, { invertColors: true }),
              ]"
            >
              {{ refundedDelta.label }}
            </span>
          </div>
          <p class="mt-[0.8rem] text-[2.2rem] font-[700] text-slate-900 tabular-nums">
            {{ formatCommerceMoney(performance.refundedAmount, activeCurrency) }}
          </p>
          <p class="mt-[0.5rem] text-[1.25rem] text-slate-500">
            Total refunded in period
          </p>
        </div>
      </div>

      <!-- Revenue & Orders Trend Chart -->
      <CommerceTrendChart
        :trend="performance.trend || []"
        :currency="activeCurrency"
        :granularity="performance.granularity || 'DAILY'"
        :loading="loading"
      />

      <!-- 4 Breakdown Cards (2x2 Grid) -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-[1.6rem]">
        <!-- 1. Order Source / Channel Breakdown -->
        <div class="rounded-xl border border-slate-200 bg-white p-[2rem] shadow-sm">
          <div class="flex items-center justify-between gap-[1rem] mb-[1.6rem]">
            <div>
              <h3 class="text-[1.65rem] font-[700] text-slate-900">Channel / Source Breakdown</h3>
              <p class="text-[1.25rem] text-slate-500 mt-[0.2rem]">
                Orders and paid revenue by sales channel (including AI assistants)
              </p>
            </div>
            <span class="material-symbols-outlined text-[2.2rem] text-slate-400">hub</span>
          </div>

          <div
            v-if="channelBreakdown.length === 0"
            class="py-[3rem] text-center text-[1.35rem] text-slate-400"
          >
            No channel activity recorded for this period.
          </div>

          <div v-else class="space-y-[1.2rem]">
            <NuxtLink
              v-for="item in channelBreakdown"
              :key="item.channel"
              :to="getChannelOrdersLink(item.channel)"
              class="block rounded-lg border border-slate-100 p-[1.2rem] transition-colors hover:border-slate-300 hover:bg-slate-50/70"
            >
              <div class="flex flex-wrap items-center justify-between gap-[0.8rem]">
                <div class="flex items-center gap-[0.8rem]">
                  <span
                    :class="[
                      'inline-flex items-center gap-[0.4rem] rounded-full px-[0.9rem] py-[0.25rem] text-[1.2rem] font-[700]',
                      getChannelBadgeMeta(item.channel).badgeClass,
                    ]"
                  >
                    <span class="material-symbols-outlined text-[1.45rem]">
                      {{ getChannelBadgeMeta(item.channel).icon }}
                    </span>
                    {{ item.label || getChannelBadgeMeta(item.channel).label }}
                  </span>
                  <span class="text-[1.25rem] text-slate-500">
                    {{ Number(item.orders || 0).toLocaleString() }} orders
                    <template v-if="Number(item.bookings || 0) > 0">
                      · {{ Number(item.bookings).toLocaleString() }} bookings
                    </template>
                  </span>
                </div>
                <div class="flex items-center gap-[0.8rem] tabular-nums">
                  <span class="text-[1.35rem] font-[700] text-slate-900">
                    {{ formatCommerceMoney(item.paidRevenue, activeCurrency) }}
                  </span>
                  <span class="text-[1.2rem] font-[600] text-slate-500">
                    {{ formatPercent(item.sharePercent) }}
                  </span>
                </div>
              </div>
              <div class="mt-[0.8rem] h-[0.55rem] w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  class="h-full rounded-full bg-primary transition-all"
                  :style="{ width: `${Math.min(100, Math.max(0, Number(item.sharePercent || 0)))}%` }"
                />
              </div>
            </NuxtLink>
          </div>
        </div>

        <!-- 2. Payment Gateway & Status Breakdown -->
        <div class="rounded-xl border border-slate-200 bg-white p-[2rem] shadow-sm">
          <div class="flex items-center justify-between gap-[1rem] mb-[1.6rem]">
            <div>
              <h3 class="text-[1.65rem] font-[700] text-slate-900">Payment Health &amp; Gateways</h3>
              <p class="text-[1.25rem] text-slate-500 mt-[0.2rem]">
                Payment outcomes and volume across configured gateways
              </p>
            </div>
            <span class="material-symbols-outlined text-[2.2rem] text-slate-400">payments</span>
          </div>

          <div
            v-if="paymentStatusBuckets.length === 0 && paymentGateways.length === 0"
            class="py-[3rem] text-center text-[1.35rem] text-slate-400"
          >
            No payment activity recorded for this period.
          </div>

          <div v-else class="space-y-[1.8rem]">
            <!-- Status Buckets -->
            <div v-if="paymentStatusBuckets.length > 0">
              <p class="mb-[0.8rem] text-[1.15rem] font-[700] uppercase tracking-wider text-slate-500">
                By Payment Status
              </p>
              <div class="grid grid-cols-2 gap-[0.9rem]">
                <div
                  v-for="bucket in paymentStatusBuckets"
                  :key="bucket.status"
                  class="rounded-lg border border-slate-100 p-[1.1rem]"
                >
                  <div class="flex items-center justify-between gap-[0.5rem]">
                    <span
                      :class="[
                        'inline-flex items-center rounded-full px-[0.8rem] py-[0.2rem] text-[1.15rem] font-[700]',
                        getPaymentStatusBadgeClass(bucket.status),
                      ]"
                    >
                      {{ formatStatusLabel(bucket.status) }}
                    </span>
                    <span class="text-[1.25rem] font-[700] text-slate-700 tabular-nums">
                      {{ Number(bucket.count || 0).toLocaleString() }}
                    </span>
                  </div>
                  <p class="mt-[0.6rem] text-[1.4rem] font-[700] text-slate-900 tabular-nums">
                    {{ formatCommerceMoney(bucket.amount, activeCurrency) }}
                  </p>
                </div>
              </div>
            </div>

            <!-- Gateways -->
            <div v-if="paymentGateways.length > 0">
              <p class="mb-[0.8rem] text-[1.15rem] font-[700] uppercase tracking-wider text-slate-500">
                By Gateway
              </p>
              <div class="divide-y divide-slate-100 rounded-lg border border-slate-100">
                <div
                  v-for="gw in paymentGateways"
                  :key="gw.gateway"
                  class="flex items-center justify-between gap-[1rem] px-[1.2rem] py-[0.95rem]"
                >
                  <div class="flex items-center gap-[0.8rem]">
                    <span class="font-[700] text-slate-800">
                      {{ formatStatusLabel(gw.gateway) }}
                    </span>
                    <span class="text-[1.2rem] text-slate-500">
                      {{ Number(gw.count || 0).toLocaleString() }} txns
                    </span>
                  </div>
                  <span class="font-[700] text-slate-900 tabular-nums">
                    {{ formatCommerceMoney(gw.amount, activeCurrency) }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 3. Fulfilment Pipeline Breakdown -->
        <div class="rounded-xl border border-slate-200 bg-white p-[2rem] shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between gap-[1rem] mb-[1.6rem]">
              <div>
                <h3 class="text-[1.65rem] font-[700] text-slate-900">Fulfilment Pipeline</h3>
                <p class="text-[1.25rem] text-slate-500 mt-[0.2rem]">
                  Current order progression from pending to delivered
                </p>
              </div>
              <span class="material-symbols-outlined text-[2.2rem] text-slate-400">local_shipping</span>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-5 gap-[0.8rem]">
              <div
                v-for="stage in fulfilmentStages"
                :key="stage.key"
                :class="['rounded-lg border px-[0.6rem] py-[1rem] text-center min-w-0', stage.class]"
              >
                <p class="text-[1.05rem] font-[700] uppercase tracking-normal opacity-80 truncate">
                  {{ stage.label }}
                </p>
                <p class="mt-[0.5rem] text-[2rem] font-[700] tabular-nums">
                  {{ stage.count.toLocaleString() }}
                </p>
              </div>
            </div>
          </div>

          <!-- Stuck Unfulfilled Paid Orders (> 72h) -->
          <div class="mt-[1.6rem]">
            <NuxtLink
              v-if="stuckOrdersCount > 0"
              :to="stuckOrdersLink"
              class="flex flex-wrap items-center justify-between gap-[1rem] rounded-xl border border-orange-200 bg-orange-50 px-[1.4rem] py-[1.2rem] text-orange-900 transition-colors hover:bg-orange-100/80"
            >
              <div class="flex items-center gap-[0.9rem]">
                <span class="material-symbols-outlined text-[2.2rem] text-orange-600">
                  hourglass_bottom
                </span>
                <div>
                  <p class="text-[1.4rem] font-[700]">
                    {{ stuckOrdersCount.toLocaleString() }} stuck paid
                    {{ stuckOrdersCount === 1 ? "order" : "orders" }} (&gt; 72h)
                  </p>
                  <p class="text-[1.2rem] text-orange-800/90">
                    Paid orders still awaiting fulfilment beyond 72 hours
                  </p>
                </div>
              </div>
              <span class="inline-flex items-center gap-[0.3rem] text-[1.3rem] font-[700] text-orange-800">
                Inspect orders
                <span class="material-symbols-outlined text-[1.7rem]">arrow_forward</span>
              </span>
            </NuxtLink>

            <div
              v-else
              class="flex items-center gap-[0.8rem] rounded-xl border border-emerald-200 bg-emerald-50/70 px-[1.4rem] py-[1.1rem] text-emerald-800"
            >
              <span class="material-symbols-outlined text-[2rem] text-emerald-600">
                check_circle
              </span>
              <span class="text-[1.3rem] font-[600]">
                No stuck paid orders unfulfilled past 72 hours
              </span>
            </div>
          </div>
        </div>

        <!-- 4. Bookings Summary -->
        <div class="rounded-xl border border-slate-200 bg-white p-[2rem] shadow-sm">
          <div class="flex items-center justify-between gap-[1rem] mb-[1.6rem]">
            <div>
              <h3 class="text-[1.65rem] font-[700] text-slate-900">Bookings Summary</h3>
              <p class="text-[1.25rem] text-slate-500 mt-[0.2rem]">
                Service appointments, revenue, and completion performance
              </p>
            </div>
            <span class="material-symbols-outlined text-[2.2rem] text-slate-400">calendar_month</span>
          </div>

          <div class="grid grid-cols-2 gap-[1.1rem]">
            <div class="rounded-lg border border-slate-100 p-[1.2rem]">
              <p class="text-[1.15rem] font-[600] uppercase tracking-wider text-slate-500">
                Total Bookings
              </p>
              <p class="mt-[0.5rem] text-[2rem] font-[700] text-slate-900 tabular-nums">
                {{ Number(bookingsSummary.totalBookings || 0).toLocaleString() }}
              </p>
            </div>

            <div class="rounded-lg border border-slate-100 p-[1.2rem]">
              <p class="text-[1.15rem] font-[600] uppercase tracking-wider text-slate-500">
                Paid Booking Revenue
              </p>
              <p class="mt-[0.5rem] text-[2rem] font-[700] text-slate-900 tabular-nums">
                {{ formatCommerceMoney(bookingsSummary.paidBookingRevenue, activeCurrency) }}
              </p>
            </div>

            <div class="rounded-lg border border-emerald-100 bg-emerald-50/50 p-[1.2rem]">
              <p class="text-[1.15rem] font-[600] uppercase tracking-wider text-emerald-700">
                Completion Rate
              </p>
              <p class="mt-[0.5rem] text-[1.9rem] font-[700] text-emerald-800 tabular-nums">
                {{ formatPercent(bookingsSummary.completionRate) }}
              </p>
              <p class="mt-[0.3rem] text-[1.2rem] text-emerald-700/90">
                {{ Number(bookingsSummary.completedCount || 0).toLocaleString() }} completed
              </p>
            </div>

            <div class="rounded-lg border border-rose-100 bg-rose-50/50 p-[1.2rem]">
              <p class="text-[1.15rem] font-[600] uppercase tracking-wider text-rose-700">
                Cancel / No-Show Rate
              </p>
              <p class="mt-[0.5rem] text-[1.9rem] font-[700] text-rose-800 tabular-nums">
                {{ formatPercent(bookingsSummary.cancelledOrNoShowRate) }}
              </p>
              <p class="mt-[0.3rem] text-[1.2rem] text-rose-700/90">
                {{ Number(bookingsSummary.cancelledCount || 0).toLocaleString() }} cancelled ·
                {{ Number(bookingsSummary.noShowCount || 0).toLocaleString() }} no-show
              </p>
            </div>
          </div>
        </div>
      </div>

      <!-- Recent Orders List (Top 10) -->
      <div class="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div
          class="flex flex-wrap items-center justify-between gap-[1.2rem] border-b border-slate-100 px-[2rem] py-[1.6rem]"
        >
          <div>
            <h3 class="text-[1.65rem] font-[700] text-slate-900">Recent Orders</h3>
            <p class="text-[1.25rem] text-slate-500 mt-[0.2rem]">
              Most recent 10 orders for this merchant
            </p>
          </div>

          <NuxtLink
            :to="allMerchantOrdersLink"
            class="inline-flex items-center gap-[0.5rem] rounded-lg bg-primary px-[1.4rem] py-[0.8rem] text-[1.3rem] font-[700] text-white transition-colors hover:bg-primary/90"
          >
            View all orders for this merchant
            <span class="material-symbols-outlined text-[1.7rem]">arrow_forward</span>
          </NuxtLink>
        </div>

        <div
          v-if="recentOrders.length === 0"
          class="py-[4rem] px-[2rem] text-center text-slate-400"
        >
          <span class="material-symbols-outlined text-[3.2rem] mb-[0.6rem]">receipt_long</span>
          <p class="text-[1.4rem] font-[600] text-slate-600">No recent orders found</p>
          <p class="mt-[0.2rem] text-[1.25rem] text-slate-400">
            Orders placed with this store will appear here.
          </p>
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-slate-100 bg-slate-50 text-[1.2rem] font-[700] uppercase tracking-wider text-slate-500">
                <th class="px-[2rem] py-[1.2rem]">Order #</th>
                <th class="px-[1.6rem] py-[1.2rem]">Date</th>
                <th class="px-[1.6rem] py-[1.2rem]">Order Status</th>
                <th class="px-[1.6rem] py-[1.2rem]">Payment Status</th>
                <th class="px-[2rem] py-[1.2rem] text-right">Total</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-[1.35rem]">
              <tr
                v-for="order in recentOrders"
                :key="order.orderId || order.orderNumber"
                class="transition-colors hover:bg-slate-50/70"
              >
                <td class="px-[2rem] py-[1.3rem] font-[700] text-slate-900">
                  <NuxtLink
                    :to="getOrderExplorerLink(order.orderNumber)"
                    class="text-primary hover:underline"
                  >
                    {{ order.orderNumber || order.orderId }}
                  </NuxtLink>
                </td>
                <td class="px-[1.6rem] py-[1.3rem] text-slate-600 whitespace-nowrap">
                  {{ order.createdAt ? formatDate(order.createdAt) : "—" }}
                </td>
                <td class="px-[1.6rem] py-[1.3rem]">
                  <span
                    :class="[
                      'inline-flex items-center rounded-full px-[0.9rem] py-[0.25rem] text-[1.15rem] font-[700]',
                      getOrderStatusBadgeClass(order.status),
                    ]"
                  >
                    {{ formatStatusLabel(order.status) }}
                  </span>
                </td>
                <td class="px-[1.6rem] py-[1.3rem]">
                  <span
                    :class="[
                      'inline-flex items-center rounded-full px-[0.9rem] py-[0.25rem] text-[1.15rem] font-[700]',
                      getPaymentStatusBadgeClass(order.paymentStatus),
                    ]"
                  >
                    {{ formatStatusLabel(order.paymentStatus) }}
                  </span>
                </td>
                <td class="px-[2rem] py-[1.3rem] text-right font-[700] text-slate-900 tabular-nums whitespace-nowrap">
                  {{ formatCommerceMoney(order.totalPrice, order.currency || activeCurrency) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>
