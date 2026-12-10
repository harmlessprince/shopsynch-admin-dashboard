<script setup>
import { computed, onMounted, watch } from "vue";
import { useRouter } from "vue-router";
import { useCommerceStore } from "~/stores/commerce.store.js";
import CommerceTrendChart from "~/components/Dashboard/Commerce/CommerceTrendChart.vue";
import {
  formatCommerceMoney,
  formatDelta,
  formatPercent,
  getChannelBadgeMeta,
  getPaymentStatusBadgeClass,
  mapOverviewChannelToOrderFilter,
} from "~/components/Dashboard/Commerce/commerceFormatters.js";

const emit = defineEmits(["open-orders-explorer"]);

const router = useRouter();
const commerceStore = useCommerceStore();

const overview = computed(() => commerceStore.overview);
const loading = computed(() => commerceStore.overviewLoading);
const error = computed(() => commerceStore.overviewError);
const activeCurrency = computed(() => overview.value?.currency || commerceStore.currency || "NGN");

const filterSignature = computed(() => {
  const range = commerceStore.getCurrentDateRange();
  return [
    commerceStore.datePreset,
    range.from || "",
    range.to || "",
    commerceStore.currency,
    commerceStore.includeTestStores,
  ].join("|");
});

async function loadOverview() {
  try {
    await commerceStore.fetchOverview();
  } catch {
    // Store captures overviewError; global interceptor handles toast notifications.
  }
}

defineExpose({
  refresh: loadOverview,
});

onMounted(() => {
  loadOverview();
});

watch(filterSignature, () => {
  loadOverview();
});

const kpis = computed(() => overview.value?.kpis || {});
const channelRows = computed(() => overview.value?.channelBreakdown || []);
const statusBuckets = computed(() => overview.value?.paymentHealth?.statusBuckets || []);
const gatewayBreakdown = computed(() => overview.value?.paymentHealth?.gatewayBreakdown || []);
const fulfilment = computed(() => overview.value?.fulfilmentPipeline || {});
const bookings = computed(() => overview.value?.bookingsSummary || {});
const topMerchants = computed(() => overview.value?.topMerchants || []);

const headlineCards = computed(() => {
  const k = kpis.value;
  const ov = overview.value || {};
  return [
    {
      key: "paidRevenue",
      label: "Paid Revenue",
      value: formatCommerceMoney(k.paidRevenue, activeCurrency.value),
      delta: formatDelta(k.paidRevenueDeltaPercent),
      subtitle: `Booked Sales (GMV): ${formatCommerceMoney(k.bookedSales, activeCurrency.value)}`,
      icon: "payments",
      iconClass: "bg-emerald-50 text-emerald-600",
      cardClass: "border-emerald-200/80 bg-gradient-to-br from-emerald-50/40 via-white to-white",
      primary: true,
    },
    {
      key: "totalOrders",
      label: "Total Orders",
      value: Number(k.totalOrders || 0).toLocaleString(),
      delta: formatDelta(k.totalOrdersDeltaPercent),
      subtitle: `${Number(k.paidOrders || 0).toLocaleString()} paid orders`,
      icon: "shopping_bag",
      iconClass: "bg-indigo-50 text-indigo-600",
      cardClass: "border-slate-200 bg-white",
    },
    {
      key: "paymentConversionRate",
      label: "Payment Conversion",
      value: formatPercent(k.paymentConversionRate),
      delta: formatDelta(k.paymentConversionRateDeltaPercent),
      subtitle: "Paid orders / total orders",
      icon: "check_circle",
      iconClass: "bg-sky-50 text-sky-600",
      cardClass: "border-slate-200 bg-white",
    },
    {
      key: "averageOrderValue",
      label: "Average Order Value",
      value: formatCommerceMoney(k.averageOrderValue, activeCurrency.value),
      delta: formatDelta(k.averageOrderValueDeltaPercent),
      subtitle: "Mean value per paid order",
      icon: "receipt_long",
      iconClass: "bg-amber-50 text-amber-600",
      cardClass: "border-slate-200 bg-white",
    },
    {
      key: "activeSellingMerchants",
      label: "Active Selling Merchants",
      value: Number(ov.activeSellingMerchants || 0).toLocaleString(),
      delta: formatDelta(ov.activeSellingMerchantsDeltaPercent),
      subtitle: `of ${Number(ov.totalLiveMerchants || 0).toLocaleString()} live merchants`,
      icon: "storefront",
      iconClass: "bg-purple-50 text-purple-600",
      cardClass: "border-slate-200 bg-white",
    },
  ];
});

const maxGatewayAmount = computed(() => {
  return Math.max(...gatewayBreakdown.value.map((g) => Number(g?.amount || 0)), 1);
});

const fulfilmentSteps = computed(() => {
  const f = fulfilment.value;
  const rows = [
    { key: "pending", label: "Pending", count: Number(f.pending || 0), barClass: "bg-amber-400" },
    { key: "processing", label: "Processing", count: Number(f.processing || 0), barClass: "bg-indigo-500" },
    { key: "shipped", label: "Shipped", count: Number(f.shipped || 0), barClass: "bg-sky-500" },
    { key: "delivered", label: "Delivered", count: Number(f.delivered || 0), barClass: "bg-emerald-500" },
    { key: "cancelled", label: "Cancelled", count: Number(f.cancelled || 0), barClass: "bg-rose-400" },
  ];
  const total = rows.reduce((sum, item) => sum + item.count, 0) || 1;
  return rows.map((item) => ({
    ...item,
    percent: Math.round((item.count / total) * 100),
  }));
});

const stuckUnfulfilledCount = computed(() => Number(fulfilment.value?.stuckUnfulfilledPaidOrders || 0));

const cancelledAndNoShowCount = computed(
  () => Number(bookings.value?.cancelledCount || 0) + Number(bookings.value?.noShowCount || 0),
);

function deltaBadgeClass(delta) {
  if (delta.isPositive) return "bg-emerald-50 text-emerald-700 border border-emerald-200";
  if (delta.isNegative) return "bg-rose-50 text-rose-700 border border-rose-200";
  return "bg-slate-100 text-slate-600 border border-slate-200";
}

function handleChannelClick(channel) {
  const mapped = mapOverviewChannelToOrderFilter(channel);
  if (!mapped) return;
  emit("open-orders-explorer", { channel: mapped });
}

function handleStuckOrdersClick() {
  emit("open-orders-explorer", { stuckUnfulfilled: "true" });
}

function goToMerchantPerformance(tenantId) {
  if (!tenantId) return;
  router.push(`/dashboard/merchants/${encodeURIComponent(tenantId)}?tab=performance`);
}

function formatGatewayLabel(gateway) {
  const value = String(gateway || "").trim();
  if (!value) return "Other";
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
</script>

<template>
  <div class="space-y-[2.4rem]">
    <!-- Loading Skeleton (initial load) -->
    <div v-if="loading && !overview" class="space-y-[2.4rem]">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-[1.6rem]">
        <div
          v-for="idx in 5"
          :key="idx"
          class="bg-white rounded-xl p-[2rem] border border-slate-200 shadow-sm animate-pulse space-y-[1.2rem]"
        >
          <div class="flex items-center justify-between">
            <div class="h-[1.4rem] w-[11rem] bg-slate-200 rounded" />
            <div class="h-[3.4rem] w-[3.4rem] bg-slate-200 rounded-lg" />
          </div>
          <div class="h-[2.8rem] w-[14rem] bg-slate-200 rounded" />
          <div class="h-[1.3rem] w-[12rem] bg-slate-100 rounded" />
        </div>
      </div>

      <div class="bg-white rounded-xl p-[2rem] border border-slate-200 shadow-sm h-[36rem] animate-pulse" />

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-[2rem]">
        <div
          v-for="idx in 4"
          :key="idx"
          class="bg-white rounded-xl p-[2rem] border border-slate-200 shadow-sm h-[28rem] animate-pulse"
        />
      </div>
    </div>

    <!-- Error State -->
    <div
      v-else-if="error && !overview"
      class="bg-white rounded-xl border border-rose-200 p-[3.2rem] text-center shadow-sm"
    >
      <div class="w-[5.2rem] h-[5.2rem] rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-[1.2rem]">
        <span class="material-symbols-outlined text-[2.8rem]">error_outline</span>
      </div>
      <h2 class="text-[1.8rem] font-[700] text-slate-900">Unable to load Commerce Overview</h2>
      <p class="text-[1.4rem] text-slate-500 mt-[0.6rem] max-w-lg mx-auto">
        {{ error }}
      </p>
      <button
        type="button"
        class="mt-[1.8rem] inline-flex items-center gap-[0.8rem] px-[1.8rem] py-[0.9rem] rounded-lg bg-primary text-white text-[1.4rem] font-[600] hover:bg-primary/90 transition-colors cursor-pointer"
        @click="loadOverview"
      >
        <span class="material-symbols-outlined text-[1.8rem]">refresh</span>
        Retry
      </button>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="!loading && !overview"
      class="bg-white rounded-xl border border-slate-200 p-[3.6rem] text-center shadow-sm"
    >
      <span class="material-symbols-outlined text-[4rem] text-slate-300">monitoring</span>
      <h2 class="text-[1.8rem] font-[700] text-slate-900 mt-[1rem]">No commerce data available</h2>
      <p class="text-[1.4rem] text-slate-500 mt-[0.4rem]">
        Try selecting a different date window or currency.
      </p>
      <button
        type="button"
        class="mt-[1.6rem] inline-flex items-center gap-[0.6rem] px-[1.6rem] py-[0.8rem] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[1.3rem] font-[600] cursor-pointer"
        @click="loadOverview"
      >
        <span class="material-symbols-outlined text-[1.8rem]">refresh</span>
        Reload
      </button>
    </div>

    <!-- Main Overview Content -->
    <template v-else>
      <!-- Inline error banner if refresh failed while stale data is visible -->
      <div
        v-if="error"
        class="rounded-xl border border-rose-200 bg-rose-50/70 px-[1.6rem] py-[1.2rem] flex items-center justify-between gap-[1.2rem]"
      >
        <div class="flex items-center gap-[0.8rem] text-rose-800 text-[1.3rem] font-[500]">
          <span class="material-symbols-outlined text-[2rem]">warning</span>
          <span>{{ error }}</span>
        </div>
        <button
          type="button"
          class="px-[1.2rem] py-[0.6rem] rounded-md bg-white border border-rose-200 text-rose-700 text-[1.2rem] font-[600] hover:bg-rose-50 cursor-pointer"
          @click="loadOverview"
        >
          Retry
        </button>
      </div>

      <!-- 5 Headline KPI Cards -->
      <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-[1.6rem]">
        <div
          v-for="card in headlineCards"
          :key="card.key"
          class="rounded-xl p-[2rem] border shadow-sm transition-all flex flex-col justify-between"
          :class="card.cardClass"
        >
          <div class="flex items-start justify-between gap-[0.8rem] mb-[1.2rem]">
            <span class="text-[1.2rem] font-[700] uppercase tracking-wider text-slate-500">
              {{ card.label }}
            </span>
            <div
              class="w-[3.4rem] h-[3.4rem] rounded-lg flex items-center justify-center shrink-0"
              :class="card.iconClass"
            >
              <span class="material-symbols-outlined text-[1.9rem]">{{ card.icon }}</span>
            </div>
          </div>

          <div>
            <p
              class="text-[2.4rem] font-[700] leading-tight tracking-tight"
              :class="card.primary ? 'text-emerald-900' : 'text-slate-900'"
            >
              {{ card.value }}
            </p>

            <div class="flex items-center flex-wrap gap-[0.8rem] mt-[0.8rem]">
              <span
                class="inline-flex items-center px-[0.8rem] py-[0.2rem] rounded-full text-[1.2rem] font-[700]"
                :class="deltaBadgeClass(card.delta)"
              >
                {{ card.delta.label }}
              </span>
              <span class="text-[1.2rem] text-slate-400">vs prior period</span>
            </div>

            <p class="text-[1.25rem] text-slate-500 font-[500] mt-[0.8rem]">
              {{ card.subtitle }}
            </p>
          </div>
        </div>
      </section>

      <!-- Dual-Axis Revenue & Orders Trend Chart -->
      <CommerceTrendChart
        :trend="overview.trend || []"
        :currency="activeCurrency"
        :granularity="overview.granularity || 'DAILY'"
        :loading="loading"
      />

      <!-- 4 Breakdown Cards (2x2 Grid on Desktop) -->
      <section class="grid grid-cols-1 lg:grid-cols-2 gap-[2rem]">
        <!-- 1. Order Source / Channel -->
        <div class="bg-white rounded-xl p-[2rem] border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-start justify-between gap-[1.2rem] mb-[1.6rem]">
              <div>
                <h3 class="text-[1.7rem] font-[700] text-slate-900">Order Source / Channel</h3>
                <p class="text-[1.3rem] text-slate-500 mt-[0.2rem]">
                  Click a channel to inspect its orders in Orders Explorer
                </p>
              </div>
              <NuxtLink
                to="/dashboard/ai-analytics"
                class="inline-flex items-center gap-[0.4rem] px-[1rem] py-[0.5rem] rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[1.2rem] font-[600] border border-indigo-200 transition-colors shrink-0"
              >
                <span class="material-symbols-outlined text-[1.6rem]">smart_toy</span>
                AI Turn &amp; Cost Details
              </NuxtLink>
            </div>

            <div v-if="channelRows.length === 0" class="py-[3.2rem] text-center text-slate-400 text-[1.3rem]">
              No channel activity recorded for this period.
            </div>

            <div v-else class="space-y-[1rem]">
              <button
                v-for="row in channelRows"
                :key="row.channel"
                type="button"
                class="w-full text-left p-[1.2rem] rounded-lg border border-slate-100 hover:border-primary/40 hover:bg-slate-50/80 transition-all cursor-pointer group"
                @click="handleChannelClick(row.channel)"
              >
                <div class="flex items-center justify-between gap-[1rem] mb-[0.6rem]">
                  <div class="flex items-center gap-[0.8rem] min-w-0">
                    <span
                      class="inline-flex items-center gap-[0.5rem] px-[1rem] py-[0.3rem] rounded-full text-[1.2rem] font-[600]"
                      :class="getChannelBadgeMeta(row.channel).badgeClass"
                    >
                      <span class="material-symbols-outlined text-[1.5rem]">
                        {{ getChannelBadgeMeta(row.channel).icon }}
                      </span>
                      {{ row.label || getChannelBadgeMeta(row.channel).label }}
                    </span>
                  </div>

                  <div class="flex items-center gap-[1rem] shrink-0">
                    <span class="text-[1.4rem] font-[700] text-slate-900">
                      {{ formatCommerceMoney(row.paidRevenue, activeCurrency) }}
                    </span>
                    <span class="text-[1.2rem] font-[700] text-slate-500 w-[4.8rem] text-right">
                      {{ formatPercent(row.sharePercent) }}
                    </span>
                    <span class="material-symbols-outlined text-[1.6rem] text-slate-300 group-hover:text-primary transition-colors">
                      arrow_forward
                    </span>
                  </div>
                </div>

                <div class="w-full bg-slate-100 h-[0.6rem] rounded-full overflow-hidden">
                  <div
                    class="h-full rounded-full bg-primary transition-all duration-500"
                    :style="{ width: `${Math.min(Math.max(Number(row.sharePercent || 0), 0), 100)}%` }"
                  />
                </div>

                <div class="flex items-center gap-[1.4rem] text-[1.2rem] text-slate-500 mt-[0.6rem]">
                  <span>{{ Number(row.orders || 0).toLocaleString() }} orders</span>
                  <span>{{ Number(row.bookings || 0).toLocaleString() }} bookings</span>
                </div>
              </button>
            </div>
          </div>
        </div>

        <!-- 2. Payment Health -->
        <div class="bg-white rounded-xl p-[2rem] border border-slate-200 shadow-sm flex flex-col justify-between gap-[1.8rem]">
          <div>
            <div class="flex items-start justify-between gap-[1.2rem] mb-[1.6rem]">
              <div>
                <h3 class="text-[1.7rem] font-[700] text-slate-900">Payment Health</h3>
                <p class="text-[1.3rem] text-slate-500 mt-[0.2rem]">
                  Status distribution and volume by payment gateway
                </p>
              </div>
              <span class="material-symbols-outlined text-slate-400 text-[2.2rem]">credit_score</span>
            </div>

            <!-- Status Buckets -->
            <div v-if="statusBuckets.length > 0" class="grid grid-cols-2 gap-[1rem] mb-[1.8rem]">
              <div
                v-for="bucket in statusBuckets"
                :key="bucket.status"
                class="p-[1.2rem] rounded-lg border border-slate-100 bg-slate-50/60"
              >
                <div class="flex items-center justify-between gap-[0.6rem]">
                  <span
                    class="inline-flex items-center px-[0.8rem] py-[0.2rem] rounded-full text-[1.15rem] font-[700] uppercase"
                    :class="getPaymentStatusBadgeClass(bucket.status)"
                  >
                    {{ bucket.status }}
                  </span>
                  <span class="text-[1.2rem] font-[600] text-slate-500">
                    {{ Number(bucket.count || 0).toLocaleString() }}
                  </span>
                </div>
                <p class="text-[1.6rem] font-[700] text-slate-900 mt-[0.8rem]">
                  {{ formatCommerceMoney(bucket.amount, activeCurrency) }}
                </p>
              </div>
            </div>

            <!-- Gateway Breakdown -->
            <div>
              <h4 class="text-[1.25rem] font-[700] uppercase tracking-wider text-slate-500 mb-[1rem]">
                By Gateway
              </h4>

              <div v-if="gatewayBreakdown.length === 0" class="py-[1.6rem] text-center text-slate-400 text-[1.3rem]">
                No gateway activity for this window.
              </div>

              <div v-else class="space-y-[1rem]">
                <div
                  v-for="gw in gatewayBreakdown"
                  :key="gw.gateway"
                  class="space-y-[0.4rem]"
                >
                  <div class="flex items-center justify-between text-[1.3rem]">
                    <div class="flex items-center gap-[0.8rem]">
                      <span class="font-[600] text-slate-800">{{ formatGatewayLabel(gw.gateway) }}</span>
                      <span class="text-[1.2rem] text-slate-500">
                        {{ Number(gw.count || 0).toLocaleString() }} txns
                      </span>
                    </div>
                    <span class="font-[700] text-slate-900">
                      {{ formatCommerceMoney(gw.amount, activeCurrency) }}
                    </span>
                  </div>
                  <div class="w-full bg-slate-100 h-[0.5rem] rounded-full overflow-hidden">
                    <div
                      class="h-full rounded-full bg-indigo-500"
                      :style="{ width: `${Math.min((Number(gw.amount || 0) / maxGatewayAmount) * 100, 100)}%` }"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 3. Fulfilment Pipeline -->
        <div class="bg-white rounded-xl p-[2rem] border border-slate-200 shadow-sm flex flex-col justify-between gap-[1.8rem]">
          <div>
            <div class="flex items-start justify-between gap-[1.2rem] mb-[1.6rem]">
              <div>
                <h3 class="text-[1.7rem] font-[700] text-slate-900">Fulfilment Pipeline</h3>
                <p class="text-[1.3rem] text-slate-500 mt-[0.2rem]">
                  Order progression across fulfilment states
                </p>
              </div>
              <span class="material-symbols-outlined text-slate-400 text-[2.2rem]">local_shipping</span>
            </div>

            <div class="space-y-[1.1rem]">
              <div v-for="step in fulfilmentSteps" :key="step.key" class="space-y-[0.4rem]">
                <div class="flex items-center justify-between text-[1.3rem]">
                  <span class="font-[600] text-slate-700">{{ step.label }}</span>
                  <div class="flex items-center gap-[0.8rem]">
                    <span class="font-[700] text-slate-900">{{ step.count.toLocaleString() }}</span>
                    <span class="text-[1.2rem] text-slate-400 w-[3.8rem] text-right">{{ step.percent }}%</span>
                  </div>
                </div>
                <div class="w-full bg-slate-100 h-[0.6rem] rounded-full overflow-hidden">
                  <div
                    class="h-full rounded-full transition-all duration-500"
                    :class="step.barClass"
                    :style="{ width: `${step.percent}%` }"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- Clickable Stuck Unfulfilled Paid Orders (> 72h) CTA -->
          <button
            type="button"
            class="w-full text-left rounded-xl p-[1.4rem] border transition-all cursor-pointer flex items-center justify-between gap-[1.2rem] group"
            :class="
              stuckUnfulfilledCount > 0
                ? 'bg-amber-50/90 border-amber-300 hover:bg-amber-100/70 text-amber-950'
                : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-800'
            "
            @click="handleStuckOrdersClick"
          >
            <div class="flex items-center gap-[1.2rem]">
              <div
                class="w-[4rem] h-[4rem] rounded-lg flex items-center justify-center shrink-0"
                :class="
                  stuckUnfulfilledCount > 0
                    ? 'bg-amber-500 text-white'
                    : 'bg-emerald-100 text-emerald-700'
                "
              >
                <span class="material-symbols-outlined text-[2.2rem]">
                  {{ stuckUnfulfilledCount > 0 ? "hourglass_bottom" : "verified" }}
                </span>
              </div>
              <div>
                <p class="text-[1.3rem] font-[700]">
                  Stuck unfulfilled paid orders (&gt; 72h)
                </p>
                <p class="text-[1.2rem] opacity-80 mt-[0.2rem]">
                  {{
                    stuckUnfulfilledCount > 0
                      ? "Click to investigate delayed paid orders in Orders Explorer"
                      : "No paid orders stuck beyond 72 hours"
                  }}
                </p>
              </div>
            </div>

            <div class="flex items-center gap-[0.8rem] shrink-0">
              <span
                class="text-[2.2rem] font-[800]"
                :class="stuckUnfulfilledCount > 0 ? 'text-amber-800' : 'text-emerald-700'"
              >
                {{ stuckUnfulfilledCount.toLocaleString() }}
              </span>
              <span class="material-symbols-outlined text-[2rem] opacity-60 group-hover:translate-x-[0.2rem] transition-transform">
                arrow_forward
              </span>
            </div>
          </button>
        </div>

        <!-- 4. Bookings & Appointments -->
        <div class="bg-white rounded-xl p-[2rem] border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-start justify-between gap-[1.2rem] mb-[1.6rem]">
              <div>
                <h3 class="text-[1.7rem] font-[700] text-slate-900">Bookings &amp; Appointments</h3>
                <p class="text-[1.3rem] text-slate-500 mt-[0.2rem]">
                  Service booking volume, revenue, and completion reliability
                </p>
              </div>
              <span class="material-symbols-outlined text-slate-400 text-[2.2rem]">calendar_month</span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-[1.2rem]">
              <div class="p-[1.4rem] rounded-lg border border-slate-100 bg-slate-50/70">
                <span class="text-[1.2rem] font-[600] uppercase tracking-wider text-slate-500">
                  Total Bookings
                </span>
                <p class="text-[2.2rem] font-[700] text-slate-900 mt-[0.4rem]">
                  {{ Number(bookings.totalBookings || 0).toLocaleString() }}
                </p>
              </div>

              <div class="p-[1.4rem] rounded-lg border border-slate-100 bg-slate-50/70">
                <span class="text-[1.2rem] font-[600] uppercase tracking-wider text-slate-500">
                  Paid Booking Revenue
                </span>
                <p class="text-[2.2rem] font-[700] text-emerald-700 mt-[0.4rem]">
                  {{ formatCommerceMoney(bookings.paidBookingRevenue, activeCurrency) }}
                </p>
              </div>

              <div class="p-[1.4rem] rounded-lg border border-emerald-100 bg-emerald-50/40">
                <div class="flex items-center justify-between">
                  <span class="text-[1.2rem] font-[600] uppercase tracking-wider text-emerald-800">
                    Completed
                  </span>
                  <span class="text-[1.2rem] font-[700] text-emerald-700">
                    {{ formatPercent(bookings.completionRate) }}
                  </span>
                </div>
                <p class="text-[2rem] font-[700] text-emerald-900 mt-[0.4rem]">
                  {{ Number(bookings.completedCount || 0).toLocaleString() }}
                </p>
              </div>

              <div class="p-[1.4rem] rounded-lg border border-rose-100 bg-rose-50/40">
                <div class="flex items-center justify-between">
                  <span class="text-[1.2rem] font-[600] uppercase tracking-wider text-rose-800">
                    Cancelled / No-Show
                  </span>
                  <span class="text-[1.2rem] font-[700] text-rose-700">
                    {{ formatPercent(bookings.cancelledOrNoShowRate) }}
                  </span>
                </div>
                <p class="text-[2rem] font-[700] text-rose-900 mt-[0.4rem]">
                  {{ cancelledAndNoShowCount.toLocaleString() }}
                </p>
                <p class="text-[1.2rem] text-rose-700/80 mt-[0.2rem]">
                  {{ Number(bookings.cancelledCount || 0).toLocaleString() }} cancelled ·
                  {{ Number(bookings.noShowCount || 0).toLocaleString() }} no-show
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Top Performing Merchants Leaderboard -->
      <section class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="p-[2rem] border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-[1rem]">
          <div>
            <h3 class="text-[1.8rem] font-[700] text-slate-900">Top Performing Merchants</h3>
            <p class="text-[1.3rem] text-slate-500 mt-[0.2rem]">
              Ranked by paid revenue ({{ activeCurrency }}) — click any merchant to inspect store performance
            </p>
          </div>
          <span class="text-[1.2rem] font-[600] text-slate-500">
            Showing top {{ topMerchants.length }}
          </span>
        </div>

        <div v-if="topMerchants.length === 0" class="p-[3.2rem] text-center text-slate-400 text-[1.4rem]">
          No merchant sales recorded for this period.
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-[1.2rem] font-[700] uppercase tracking-wider text-slate-500">
                <th class="py-[1.2rem] px-[2rem] w-[6rem]">#</th>
                <th class="py-[1.2rem] px-[1.6rem]">Merchant</th>
                <th class="py-[1.2rem] px-[1.6rem] text-right">Paid Revenue</th>
                <th class="py-[1.2rem] px-[1.6rem] text-right">Paid Orders</th>
                <th class="py-[1.2rem] px-[1.6rem] text-right">Payment Conversion</th>
                <th class="py-[1.2rem] px-[2rem] text-right">Revenue Delta</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-[1.4rem]">
              <tr
                v-for="(merchant, idx) in topMerchants"
                :key="merchant.tenantId"
                class="hover:bg-slate-50/90 transition-colors cursor-pointer"
                @click="goToMerchantPerformance(merchant.tenantId)"
              >
                <td class="py-[1.4rem] px-[2rem] font-[700] text-slate-400">
                  {{ idx + 1 }}
                </td>
                <td class="py-[1.4rem] px-[1.6rem]">
                  <NuxtLink
                    :to="`/dashboard/merchants/${encodeURIComponent(merchant.tenantId)}?tab=performance`"
                    class="font-[600] text-slate-900 hover:text-primary transition-colors"
                    @click.stop
                  >
                    {{ merchant.storeName || merchant.tenantId }}
                  </NuxtLink>
                </td>
                <td class="py-[1.4rem] px-[1.6rem] text-right font-[700] text-slate-900">
                  {{ formatCommerceMoney(merchant.paidRevenue, activeCurrency) }}
                </td>
                <td class="py-[1.4rem] px-[1.6rem] text-right text-slate-700 font-[500]">
                  {{ Number(merchant.paidOrders || 0).toLocaleString() }}
                </td>
                <td class="py-[1.4rem] px-[1.6rem] text-right text-slate-700 font-[500]">
                  {{ formatPercent(merchant.paymentConversionRate) }}
                </td>
                <td class="py-[1.4rem] px-[2rem] text-right">
                  <span
                    class="inline-flex items-center px-[0.9rem] py-[0.25rem] rounded-full text-[1.2rem] font-[700]"
                    :class="deltaBadgeClass(formatDelta(merchant.revenueDeltaPercent))"
                  >
                    {{ formatDelta(merchant.revenueDeltaPercent).label }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>
