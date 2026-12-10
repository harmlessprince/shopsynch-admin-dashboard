<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useCommerceStore } from "~/stores/commerce.store.js";
import {
  WATCHLIST_SIGNAL_META,
  formatCommerceMoney,
  formatDelta,
  formatPercent,
} from "~/components/Dashboard/Commerce/commerceFormatters.js";

const router = useRouter();
const commerceStore = useCommerceStore();

const selectedSignal = ref("");
const page = ref(1);
const pageSize = 20;

const watchlist = computed(() => commerceStore.watchlist);
const loading = computed(() => commerceStore.watchlistLoading);
const error = computed(() => commerceStore.watchlistError);
const activeCurrency = computed(() => watchlist.value?.currency || commerceStore.currency || "NGN");

const signalSummary = computed(() => watchlist.value?.signalSummary || {});
const items = computed(() => watchlist.value?.items || []);
const totalItems = computed(() => Number(watchlist.value?.total ?? 0));
const totalPages = computed(() => Math.max(1, Number(watchlist.value?.totalPages ?? 1)));
const currentPage = computed(() => Number(watchlist.value?.currentPage ?? page.value));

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

const signalPills = computed(() => [
  {
    key: "SALES_DROP",
    ...WATCHLIST_SIGNAL_META.SALES_DROP,
    count: Number(signalSummary.value?.salesDropCount ?? 0),
  },
  {
    key: "HIGH_PAYMENT_FAILURE",
    ...WATCHLIST_SIGNAL_META.HIGH_PAYMENT_FAILURE,
    count: Number(signalSummary.value?.highPaymentFailureCount ?? 0),
  },
  {
    key: "STUCK_FULFILMENT",
    ...WATCHLIST_SIGNAL_META.STUCK_FULFILMENT,
    count: Number(signalSummary.value?.stuckFulfilmentCount ?? 0),
  },
  {
    key: "HIGH_REFUND_OR_CANCEL",
    ...WATCHLIST_SIGNAL_META.HIGH_REFUND_OR_CANCEL,
    count: Number(signalSummary.value?.highRefundOrCancelCount ?? 0),
  },
]);

const pageRangeLabel = computed(() => {
  if (totalItems.value === 0) return "0 results";
  const start = (currentPage.value - 1) * pageSize + 1;
  const end = Math.min(currentPage.value * pageSize, totalItems.value);
  return `Showing ${start}–${end} of ${totalItems.value.toLocaleString()} flagged merchants`;
});

async function loadWatchlist() {
  try {
    await commerceStore.fetchWatchlist({
      signal: selectedSignal.value || undefined,
      page: page.value,
      size: pageSize,
    });
  } catch {
    // Store captures watchlistError; global interceptor handles toast notifications.
  }
}

defineExpose({
  refresh: loadWatchlist,
});

onMounted(() => {
  loadWatchlist();
});

watch(filterSignature, () => {
  page.value = 1;
  loadWatchlist();
});

function selectSignal(signalKey) {
  if (signalKey === "") {
    if (selectedSignal.value === "") return;
    selectedSignal.value = "";
  } else {
    selectedSignal.value = selectedSignal.value === signalKey ? "" : signalKey;
  }
  page.value = 1;
  loadWatchlist();
}

function goToPage(nextPage) {
  if (nextPage < 1 || nextPage > totalPages.value || nextPage === currentPage.value) return;
  page.value = nextPage;
  loadWatchlist();
}

function getSignalMeta(signalKey) {
  return (
    WATCHLIST_SIGNAL_META[signalKey] || {
      label: signalKey || "Signal",
      icon: "warning",
      badgeClass: "bg-slate-100 text-slate-700 border border-slate-200",
    }
  );
}

function deltaBadgeClass(delta) {
  if (delta.isPositive) return "text-emerald-700";
  if (delta.isNegative) return "text-rose-700";
  return "text-slate-500";
}

function goToMerchantPerformance(tenantId) {
  if (!tenantId) return;
  router.push(`/dashboard/merchants/${encodeURIComponent(tenantId)}?tab=performance`);
}
</script>

<template>
  <div class="space-y-[2rem]">
    <!-- Signal Summary Filter Pills -->
    <section class="bg-white rounded-xl p-[1.8rem] border border-slate-200 shadow-sm">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-[1rem] mb-[1.4rem]">
        <div>
          <h2 class="text-[1.7rem] font-[700] text-slate-900">Merchant Risk &amp; Attention Watchlist</h2>
          <p class="text-[1.3rem] text-slate-500 mt-[0.2rem]">
            Filter flagged merchants by signal type to investigate revenue drops, payment issues, or delayed fulfilment
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-[1rem]">
        <!-- All Flagged Pill -->
        <button
          type="button"
          class="inline-flex items-center gap-[0.8rem] px-[1.4rem] py-[0.8rem] rounded-full text-[1.3rem] font-[600] border transition-all cursor-pointer"
          :class="
            selectedSignal === ''
              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
          "
          @click="selectSignal('')"
        >
          <span>All Flagged</span>
          <span
            class="px-[0.8rem] py-[0.1rem] rounded-full text-[1.2rem] font-[700]"
            :class="selectedSignal === '' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'"
          >
            {{ Number(signalSummary.totalFlaggedMerchants ?? 0).toLocaleString() }}
          </span>
        </button>

        <!-- 4 Signal Pills -->
        <button
          v-for="pill in signalPills"
          :key="pill.key"
          type="button"
          class="inline-flex items-center gap-[0.7rem] px-[1.4rem] py-[0.8rem] rounded-full text-[1.3rem] font-[600] border transition-all cursor-pointer"
          :class="
            selectedSignal === pill.key
              ? pill.pillActiveClass
              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
          "
          :title="pill.description"
          @click="selectSignal(pill.key)"
        >
          <span class="material-symbols-outlined text-[1.7rem]">{{ pill.icon }}</span>
          <span>{{ pill.label }}</span>
          <span
            class="px-[0.8rem] py-[0.1rem] rounded-full text-[1.2rem] font-[700]"
            :class="selectedSignal === pill.key ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'"
          >
            {{ pill.count.toLocaleString() }}
          </span>
        </button>
      </div>
    </section>

    <!-- Error State -->
    <div
      v-if="error && !loading"
      class="bg-white rounded-xl border border-rose-200 p-[3.2rem] text-center shadow-sm"
    >
      <div class="w-[5.2rem] h-[5.2rem] rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-[1.2rem]">
        <span class="material-symbols-outlined text-[2.8rem]">error_outline</span>
      </div>
      <h3 class="text-[1.8rem] font-[700] text-slate-900">Unable to load Watchlist</h3>
      <p class="text-[1.4rem] text-slate-500 mt-[0.6rem] max-w-lg mx-auto">
        {{ error }}
      </p>
      <button
        type="button"
        class="mt-[1.8rem] inline-flex items-center gap-[0.8rem] px-[1.8rem] py-[0.9rem] rounded-lg bg-primary text-white text-[1.4rem] font-[600] hover:bg-primary/90 transition-colors cursor-pointer"
        @click="loadWatchlist"
      >
        <span class="material-symbols-outlined text-[1.8rem]">refresh</span>
        Retry
      </button>
    </div>

    <!-- Loading Skeleton -->
    <div
      v-else-if="loading && items.length === 0"
      class="bg-white rounded-xl border border-slate-200 shadow-sm p-[2rem] space-y-[1.4rem] animate-pulse"
    >
      <div v-for="idx in 6" :key="idx" class="flex items-center justify-between gap-[1.6rem] py-[1rem] border-b border-slate-100 last:border-b-0">
        <div class="space-y-[0.6rem] w-[24rem]">
          <div class="h-[1.6rem] w-[16rem] bg-slate-200 rounded" />
          <div class="h-[1.2rem] w-[10rem] bg-slate-100 rounded" />
        </div>
        <div class="h-[2.4rem] w-[26rem] bg-slate-100 rounded-full" />
        <div class="h-[1.6rem] w-[10rem] bg-slate-200 rounded" />
        <div class="h-[1.6rem] w-[8rem] bg-slate-100 rounded" />
      </div>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="!loading && items.length === 0"
      class="bg-white rounded-xl border border-slate-200 p-[4rem] text-center shadow-sm"
    >
      <div class="w-[5.2rem] h-[5.2rem] rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-[1.2rem]">
        <span class="material-symbols-outlined text-[2.8rem]">check_circle</span>
      </div>
      <h3 class="text-[1.8rem] font-[700] text-slate-900">
        No merchants currently flagged for this window
      </h3>
      <p class="text-[1.4rem] text-slate-500 mt-[0.5rem]">
        {{
          selectedSignal
            ? "No merchants match the selected signal filter in this date range."
            : "All monitored stores are operating within healthy thresholds."
        }}
      </p>
      <button
        v-if="selectedSignal"
        type="button"
        class="mt-[1.6rem] inline-flex items-center gap-[0.6rem] px-[1.6rem] py-[0.8rem] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[1.3rem] font-[600] cursor-pointer"
        @click="selectSignal('')"
      >
        Show all flagged merchants
      </button>
    </div>

    <!-- Paginated Watchlist Table -->
    <section v-else class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div class="relative overflow-x-auto">
        <div
          v-if="loading"
          class="absolute inset-0 bg-white/60 flex items-center justify-center z-10"
        >
          <span class="material-symbols-outlined animate-spin text-primary text-[2.8rem]">
            progress_activity
          </span>
        </div>

        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 text-[1.2rem] font-[700] uppercase tracking-wider text-slate-500">
              <th class="py-[1.2rem] px-[2rem]">Merchant</th>
              <th class="py-[1.2rem] px-[1.6rem]">Active Signals &amp; Reasons</th>
              <th class="py-[1.2rem] px-[1.6rem] text-right">Paid Revenue</th>
              <th class="py-[1.2rem] px-[1.6rem] text-right">Orders</th>
              <th class="py-[1.2rem] px-[1.6rem] text-right">Stuck (&gt; 72h)</th>
              <th class="py-[1.2rem] px-[1.6rem] text-right">Risk Rates</th>
              <th class="py-[1.2rem] px-[2rem] text-right">Action</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100 text-[1.4rem]">
            <tr
              v-for="row in items"
              :key="row.tenantId"
              class="hover:bg-slate-50/90 transition-colors cursor-pointer align-top"
              @click="goToMerchantPerformance(row.tenantId)"
            >
              <!-- Store Name & Slug -->
              <td class="py-[1.6rem] px-[2rem] whitespace-nowrap">
                <NuxtLink
                  :to="`/dashboard/merchants/${encodeURIComponent(row.tenantId)}?tab=performance`"
                  class="font-[700] text-slate-900 hover:text-primary transition-colors block"
                  @click.stop
                >
                  {{ row.storeName || row.tenantId }}
                </NuxtLink>
                <span v-if="row.storeSlug" class="text-[1.2rem] text-slate-400 font-mono">
                  {{ row.storeSlug }}
                </span>
              </td>

              <!-- Active Signal Badges + Reasons -->
              <td class="py-[1.6rem] px-[1.6rem] min-w-[28rem]">
                <div class="space-y-[0.6rem]">
                  <div
                    v-for="(sig, sIdx) in row.signals || []"
                    :key="`${row.tenantId}-${sig.signal}-${sIdx}`"
                    class="flex flex-wrap items-center gap-[0.6rem]"
                  >
                    <span
                      class="inline-flex items-center gap-[0.4rem] px-[0.8rem] py-[0.2rem] rounded-full text-[1.15rem] font-[700] shrink-0"
                      :class="getSignalMeta(sig.signal).badgeClass"
                    >
                      <span class="material-symbols-outlined text-[1.4rem]">
                        {{ getSignalMeta(sig.signal).icon }}
                      </span>
                      {{ getSignalMeta(sig.signal).label }}
                    </span>
                    <span class="text-[1.25rem] text-slate-600">
                      {{ sig.reason }}
                    </span>
                  </div>
                </div>
              </td>

              <!-- Paid Revenue & Delta -->
              <td class="py-[1.6rem] px-[1.6rem] text-right whitespace-nowrap">
                <p class="font-[700] text-slate-900">
                  {{ formatCommerceMoney(row.paidRevenue, activeCurrency) }}
                </p>
                <p
                  class="text-[1.2rem] font-[600] mt-[0.2rem]"
                  :class="deltaBadgeClass(formatDelta(row.revenueDeltaPercent))"
                >
                  {{ formatDelta(row.revenueDeltaPercent).label }} vs prior
                </p>
              </td>

              <!-- Order Count -->
              <td class="py-[1.6rem] px-[1.6rem] text-right font-[600] text-slate-800 whitespace-nowrap">
                {{ Number(row.orderCount || 0).toLocaleString() }}
              </td>

              <!-- Stuck Orders (> 72h) -->
              <td class="py-[1.6rem] px-[1.6rem] text-right whitespace-nowrap">
                <span
                  class="inline-flex items-center justify-center px-[0.9rem] py-[0.25rem] rounded-full text-[1.25rem] font-[700]"
                  :class="
                    Number(row.stuckOrderCount || 0) > 0
                      ? 'bg-orange-50 text-orange-800 border border-orange-200'
                      : 'bg-slate-100 text-slate-500'
                  "
                >
                  {{ Number(row.stuckOrderCount || 0).toLocaleString() }}
                </span>
              </td>

              <!-- Failure & Refund/Cancel Rates -->
              <td class="py-[1.6rem] px-[1.6rem] text-right whitespace-nowrap text-[1.25rem] text-slate-600">
                <div>
                  <span class="text-slate-400">Fail:</span>
                  <span class="font-[600] text-slate-800 ml-[0.4rem]">
                    {{ formatPercent(row.paymentFailureRate) }}
                  </span>
                </div>
                <div class="mt-[0.2rem]">
                  <span class="text-slate-400">Refund/Cancel:</span>
                  <span class="font-[600] text-slate-800 ml-[0.4rem]">
                    {{ formatPercent(row.refundCancelRate) }}
                  </span>
                </div>
              </td>

              <!-- Quick Inspect Link -->
              <td class="py-[1.6rem] px-[2rem] text-right whitespace-nowrap">
                <NuxtLink
                  :to="`/dashboard/merchants/${encodeURIComponent(row.tenantId)}?tab=performance`"
                  class="inline-flex items-center gap-[0.4rem] px-[1.2rem] py-[0.6rem] rounded-lg border border-slate-200 bg-white hover:border-primary hover:text-primary text-slate-700 text-[1.25rem] font-[600] transition-colors"
                  @click.stop
                >
                  Inspect
                  <span class="material-symbols-outlined text-[1.5rem]">arrow_forward</span>
                </NuxtLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination Controls -->
      <div class="px-[2rem] py-[1.4rem] border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-[1rem] text-[1.3rem]">
        <span class="text-slate-500 font-[500]">
          {{ pageRangeLabel }}
        </span>

        <div class="flex items-center gap-[0.8rem]">
          <button
            type="button"
            class="inline-flex items-center gap-[0.4rem] px-[1.2rem] py-[0.6rem] rounded-lg border border-slate-200 bg-white text-slate-700 font-[600] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            :disabled="currentPage <= 1 || loading"
            @click="goToPage(currentPage - 1)"
          >
            <span class="material-symbols-outlined text-[1.6rem]">chevron_left</span>
            Previous
          </button>

          <span class="px-[1rem] py-[0.6rem] text-slate-600 font-[600]">
            Page {{ currentPage }} of {{ totalPages }}
          </span>

          <button
            type="button"
            class="inline-flex items-center gap-[0.4rem] px-[1.2rem] py-[0.6rem] rounded-lg border border-slate-200 bg-white text-slate-700 font-[600] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            :disabled="currentPage >= totalPages || loading"
            @click="goToPage(currentPage + 1)"
          >
            Next
            <span class="material-symbols-outlined text-[1.6rem]">chevron_right</span>
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
