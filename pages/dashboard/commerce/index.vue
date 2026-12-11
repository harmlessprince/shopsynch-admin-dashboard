<script setup>
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useCommerceStore } from "~/stores/commerce.store.js";
import CommerceOverviewTab from "~/components/Dashboard/Commerce/CommerceOverviewTab.vue";
import CommerceWatchlistTab from "~/components/Dashboard/Commerce/CommerceWatchlistTab.vue";
import CommerceOrdersExplorerTab from "~/components/Dashboard/Commerce/CommerceOrdersExplorerTab.vue";

definePageMeta({
  layout: "dashboard",
  middleware: "auth-middleware",
  name: "dashboard-commerce",
});

const route = useRoute();
const router = useRouter();
const commerceStore = useCommerceStore();

const VALID_TABS = ["overview", "watchlist", "orders"];

const activeTab = computed(() => {
  const queryTab = String(route.query.tab || "overview").toLowerCase();
  return VALID_TABS.includes(queryTab) ? queryTab : "overview";
});

const overviewTabRef = ref(null);
const watchlistTabRef = ref(null);
const ordersTabRef = ref(null);

const datePresets = [
  { label: "7d", value: "7d" },
  { label: "30d", value: "30d" },
  { label: "90d", value: "90d" },
  { label: "Custom", value: "custom" },
];

const showCustomRange = ref(commerceStore.datePreset === "custom");
const initialRange = commerceStore.getCurrentDateRange();
const customFromInput = ref(commerceStore.customFrom || initialRange.from || "");
const customToInput = ref(commerceStore.customTo || initialRange.to || "");

const isActiveTabLoading = computed(() => {
  if (activeTab.value === "overview") return commerceStore.overviewLoading;
  if (activeTab.value === "watchlist") return commerceStore.watchlistLoading;
  return commerceStore.ordersLoading;
});

const watchlistFlaggedCount = computed(() => {
  const count = commerceStore.watchlist?.signalSummary?.totalFlaggedMerchants;
  return count !== undefined && count !== null ? Number(count) : null;
});

function selectDatePreset(preset) {
  if (preset === "custom") {
    showCustomRange.value = true;
    const current = commerceStore.getCurrentDateRange();
    if (!customFromInput.value && current.from) customFromInput.value = current.from;
    if (!customToInput.value && current.to) customToInput.value = current.to;
    return;
  }
  showCustomRange.value = false;
  commerceStore.setDatePreset(preset);
}

function applyCustomRange() {
  if (!customFromInput.value || !customToInput.value) return;
  if (customFromInput.value > customToInput.value) return;
  commerceStore.setCustomDateRange(customFromInput.value, customToInput.value);
}

function handleCurrencyChange(event) {
  commerceStore.setCurrency(event.target.value);
}

function toggleIncludeTestStores() {
  commerceStore.setIncludeTestStores(!commerceStore.includeTestStores);
}

function handleRefresh() {
  if (activeTab.value === "overview") {
    overviewTabRef.value?.refresh?.();
  } else if (activeTab.value === "watchlist") {
    watchlistTabRef.value?.refresh?.();
  } else if (activeTab.value === "orders") {
    ordersTabRef.value?.refresh?.();
  }
}

function switchTab(tabKey) {
  if (!VALID_TABS.includes(tabKey)) return;
  router.replace({
    path: "/dashboard/commerce",
    query: tabKey === "overview" ? {} : { tab: tabKey },
  });
}

function handleOpenOrdersExplorer(filterParams = {}) {
  router.push({
    path: "/dashboard/commerce",
    query: {
      tab: "orders",
      ...filterParams,
    },
  });
}
</script>

<template>
  <div class="space-y-[2.4rem] text-[1.4rem] text-slate-800 pb-[6rem]">
    <!-- Top Header & Shared Global Controls -->
    <header class="bg-white rounded-xl p-[2rem] sm:p-[2.4rem] shadow-sm border border-slate-200">
      <div class="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-[1.6rem]">
        <div>
          <div class="flex items-center gap-[1rem]">
            <span class="material-symbols-outlined text-primary text-[2.8rem]">shopping_bag</span>
            <h1 class="text-[2.2rem] sm:text-[2.4rem] font-[700] text-slate-900 tracking-tight">
              Commerce Hub
            </h1>
          </div>
          <p class="text-[1.4rem] text-slate-500 mt-[0.4rem]">
            Platform-wide sales, payment conversion, fulfilment health, merchant watchlist, and order explorer
          </p>
        </div>

        <!-- Global Controls -->
        <div class="flex flex-wrap items-center gap-[1rem]">
          <!-- Date Range Presets -->
          <div class="inline-flex rounded-lg bg-slate-100 p-[0.4rem] border border-slate-200 text-[1.3rem] font-[600]">
            <button
              v-for="preset in datePresets"
              :key="preset.value"
              type="button"
              class="px-[1.2rem] py-[0.7rem] rounded-md transition-all cursor-pointer"
              :class="
                (preset.value === 'custom' ? showCustomRange : !showCustomRange && commerceStore.datePreset === preset.value)
                  ? 'bg-white text-primary shadow-sm font-[700]'
                  : 'text-slate-600 hover:text-slate-900'
              "
              @click="selectDatePreset(preset.value)"
            >
              {{ preset.label }}
            </button>
          </div>

          <!-- Currency Switcher -->
          <div class="inline-flex items-center gap-[0.6rem] rounded-lg border border-slate-200 bg-white px-[1rem] py-[0.7rem]">
            <span class="text-[1.2rem] font-[600] text-slate-400 uppercase">Currency</span>
            <select
              :value="commerceStore.currency"
              aria-label="Select currency"
              class="text-[1.3rem] font-[700] text-slate-800 bg-transparent focus:outline-none cursor-pointer"
              @change="handleCurrencyChange"
            >
              <option
                v-for="code in commerceStore.availableCurrencies"
                :key="code"
                :value="code"
              >
                {{ code }}
              </option>
            </select>
          </div>

          <!-- Include Test Stores Toggle -->
          <label
            class="inline-flex items-center gap-[0.8rem] px-[1.2rem] py-[0.7rem] rounded-lg border border-slate-200 bg-white text-[1.3rem] font-[600] text-slate-700 cursor-pointer select-none"
          >
            <button
              type="button"
              role="switch"
              :aria-checked="commerceStore.includeTestStores"
              class="relative inline-flex h-[2rem] w-[3.6rem] shrink-0 items-center rounded-full transition-colors cursor-pointer"
              :class="commerceStore.includeTestStores ? 'bg-primary' : 'bg-slate-300'"
              @click="toggleIncludeTestStores"
            >
              <span
                class="inline-block h-[1.4rem] w-[1.4rem] transform rounded-full bg-white shadow transition-transform"
                :class="commerceStore.includeTestStores ? 'translate-x-[1.9rem]' : 'translate-x-[0.3rem]'"
              />
            </button>
            <span>Include test stores</span>
          </label>

          <!-- Refresh Button -->
          <button
            type="button"
            class="inline-flex items-center gap-[0.6rem] px-[1.4rem] py-[0.8rem] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[1.3rem] font-[600] shadow-2xs transition-colors disabled:opacity-50 cursor-pointer"
            :disabled="isActiveTabLoading"
            @click="handleRefresh"
          >
            <span
              class="material-symbols-outlined text-[1.8rem]"
              :class="{ 'animate-spin text-primary': isActiveTabLoading }"
            >
              refresh
            </span>
            Refresh
          </button>
        </div>
      </div>

      <!-- Inline Custom Date Picker Row -->
      <div
        v-if="showCustomRange"
        class="mt-[1.6rem] pt-[1.6rem] border-t border-slate-100 flex flex-wrap items-center gap-[1.2rem] bg-slate-50 p-[1.4rem] rounded-lg text-[1.3rem]"
      >
        <div class="flex items-center gap-[0.8rem] text-slate-600 font-[500]">
          <span class="material-symbols-outlined text-[1.8rem]">calendar_today</span>
          <span>From:</span>
          <input
            v-model="customFromInput"
            type="date"
            :max="customToInput || undefined"
            class="rounded-md border border-slate-200 px-[1.2rem] py-[0.7rem] bg-white font-[500] text-slate-800 focus:outline-primary"
          >
        </div>

        <div class="flex items-center gap-[0.8rem] text-slate-600 font-[500]">
          <span>To:</span>
          <input
            v-model="customToInput"
            type="date"
            :min="customFromInput || undefined"
            class="rounded-md border border-slate-200 px-[1.2rem] py-[0.7rem] bg-white font-[500] text-slate-800 focus:outline-primary"
          >
        </div>

        <button
          type="button"
          class="px-[1.6rem] py-[0.7rem] rounded-md bg-primary hover:bg-primary/90 text-white font-[700] transition-colors shadow-2xs disabled:opacity-50 cursor-pointer"
          :disabled="!customFromInput || !customToInput || customFromInput > customToInput"
          @click="applyCustomRange"
        >
          Apply Range
        </button>
      </div>
    </header>

    <!-- 3-Tab Navigation Bar -->
    <div class="border-b border-slate-200">
      <nav class="flex gap-[2.4rem] -mb-px text-[1.5rem] font-[600] overflow-x-auto">
        <button
          type="button"
          class="pb-[1.2rem] border-b-2 flex items-center gap-[0.8rem] transition-all whitespace-nowrap cursor-pointer"
          :class="
            activeTab === 'overview'
              ? 'border-primary text-primary font-[700]'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
          "
          @click="switchTab('overview')"
        >
          <span class="material-symbols-outlined text-[2rem]">insights</span>
          Overview
        </button>

        <button
          type="button"
          class="pb-[1.2rem] border-b-2 flex items-center gap-[0.8rem] transition-all whitespace-nowrap cursor-pointer"
          :class="
            activeTab === 'watchlist'
              ? 'border-primary text-primary font-[700]'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
          "
          @click="switchTab('watchlist')"
        >
          <span class="material-symbols-outlined text-[2rem]">notification_important</span>
          Watchlist
          <span
            v-if="watchlistFlaggedCount !== null"
            class="px-[0.9rem] py-[0.15rem] rounded-full text-[1.2rem] font-[700]"
            :class="
              watchlistFlaggedCount > 0
                ? 'bg-rose-100 text-rose-700'
                : 'bg-slate-100 text-slate-600'
            "
          >
            {{ watchlistFlaggedCount.toLocaleString() }}
          </span>
        </button>

        <button
          type="button"
          class="pb-[1.2rem] border-b-2 flex items-center gap-[0.8rem] transition-all whitespace-nowrap cursor-pointer"
          :class="
            activeTab === 'orders'
              ? 'border-primary text-primary font-[700]'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
          "
          @click="switchTab('orders')"
        >
          <span class="material-symbols-outlined text-[2rem]">receipt_long</span>
          Orders Explorer
        </button>
      </nav>
    </div>

    <!-- Active Tab Panel -->
    <CommerceOverviewTab
      v-if="activeTab === 'overview'"
      ref="overviewTabRef"
      @open-orders-explorer="handleOpenOrdersExplorer"
    />

    <CommerceWatchlistTab
      v-else-if="activeTab === 'watchlist'"
      ref="watchlistTabRef"
    />

    <CommerceOrdersExplorerTab
      v-else-if="activeTab === 'orders'"
      ref="ordersTabRef"
    />
  </div>
</template>
