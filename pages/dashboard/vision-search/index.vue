<script setup>
import { ref, computed, watch, onMounted } from "vue";
import { useAdminVisualSearchStore } from "~/stores/adminVisualSearch.store.js";
import { useToastStore } from "~/stores/toast.store.js";

definePageMeta({
  layout: "dashboard",
  name: "dashboard-vision-search",
});

useHead({
  title: "Vision Model - ShopSynch Admin",
});

const store = useAdminVisualSearchStore();
const toastStore = useToastStore();

const usageDays = ref(30);
const selectedTenantId = ref("");
const manualTenantId = ref("");
const singleProductId = ref("");
const confirmAllOpen = ref(false);
const confirmReenqueueTarget = ref(null);

// Product index explorer filters
const statusFilter = ref("");
const productSearch = ref("");
const currentPage = ref(0);
const detailDrawerOpen = ref(false);

const effectiveTenantId = computed(() => {
  return (manualTenantId.value || selectedTenantId.value || "").trim();
});

const tenantOptions = computed(() =>
  (store.tenants || []).map((t) => ({
    label: tenantLabel(t),
    value: t.id || t.tenantId,
  })),
);

const searchCoveragePct = computed(() => {
  const total = store.coverage?.totalActiveProducts || 0;
  const done = store.coverage?.withSearchEmbedding || 0;
  if (!total) return 0;
  return Math.min(100, Math.round((done / total) * 100));
});

const imageCoveragePct = computed(() => {
  const total = store.coverage?.totalActiveProductsWithImages || 0;
  const done = store.coverage?.withImageEmbedding || 0;
  if (!total) return 0;
  return Math.min(100, Math.round((done / total) * 100));
});

const cacheHitRate = computed(() => {
  const total = store.usage?.totalCalls || 0;
  const hits = store.usage?.cacheHits || 0;
  if (!total) return "0%";
  return `${Math.round((hits / total) * 100)}%`;
});

const formattedCost = computed(() => {
  const raw = Number(store.usage?.totalEstimatedCostUsd ?? 0);
  return `$${raw.toFixed(6)}`;
});

const handleTenantSearch = async (query) => {
  await store.fetchTenants(query || "");
};

const loadProducts = async (page = 0) => {
  currentPage.value = page;
  await store.fetchIndexedProducts({
    tenantId: effectiveTenantId.value,
    status: statusFilter.value,
    search: productSearch.value,
    page,
    limit: 20,
  });
};

const refreshAll = async () => {
  await Promise.all([
    store.fetchHealth(),
    store.fetchUsage(usageDays.value),
    store.fetchCoverage(effectiveTenantId.value),
    loadProducts(currentPage.value),
  ]);
};

const onDaysChange = async (days) => {
  usageDays.value = days;
  await store.fetchUsage(days);
};

const handleTenantBackfill = async () => {
  if (!effectiveTenantId.value) {
    toastStore.error("Select a store or enter a tenant ID first.");
    return;
  }
  const res = await store.enqueueTenantBackfill(effectiveTenantId.value);
  if (res?.status) {
    toastStore.success(`Queued ${res.data?.queuedProducts ?? 0} product(s) for visual indexing.`);
    await Promise.all([store.fetchCoverage(effectiveTenantId.value), loadProducts(0)]);
  }
};

const handleSingleProductEnqueue = async (tenantId = effectiveTenantId.value, productId = singleProductId.value.trim()) => {
  if (!tenantId || !productId) {
    toastStore.error("Select a store and enter a product ID to enqueue.");
    return;
  }
  const res = await store.enqueueSingleProduct(tenantId, productId);
  if (res?.status) {
    toastStore.success(`Queued "${res.data?.productName || productId}" for visual & search indexing.`);
    if (productId === singleProductId.value.trim()) {
      singleProductId.value = "";
    }
    await Promise.all([store.fetchCoverage(effectiveTenantId.value), loadProducts(currentPage.value)]);
  }
};

const requestReenqueueConfirm = (tenantId, productId, productName = "") => {
  if (!tenantId || !productId) {
    toastStore.error("Select a store and enter a product ID to enqueue.");
    return;
  }
  confirmReenqueueTarget.value = { tenantId, productId, productName };
};

const confirmSingleProductEnqueue = async () => {
  const target = confirmReenqueueTarget.value;
  if (!target) return;
  confirmReenqueueTarget.value = null;
  await handleSingleProductEnqueue(target.tenantId, target.productId);
};

const handleAllBackfill = async () => {
  confirmAllOpen.value = false;
  const res = await store.enqueueAllTenantsBackfill();
  if (res?.status) {
    toastStore.success(
      `Scanned ${res.data?.tenantsScanned ?? 0} active store(s) and queued ${res.data?.queuedProducts ?? 0} product(s).`,
    );
    await Promise.all([store.fetchCoverage(effectiveTenantId.value), loadProducts(0)]);
  }
};

const handleProcessBatchNow = async () => {
  const res = await store.processPendingBatchNow(usageDays.value, effectiveTenantId.value);
  if (res?.status) {
    toastStore.success(`Processed ${res.data?.processedProducts ?? 0} queued product(s) on local Gemma node.`);
    await loadProducts(currentPage.value);
  }
};

const openProductDetail = async (row) => {
  detailDrawerOpen.value = true;
  store.selectedProductDetail = null;
  await store.fetchProductDetail(row.tenantId, row.productId);
};

const setStatusFilter = async (status) => {
  statusFilter.value = statusFilter.value === status ? "" : status;
  await loadProducts(0);
};

const statusBadgeClass = (status) => {
  switch (status) {
    case "FULLY_INDEXED":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "TEXT_INDEXED":
      return "bg-sky-50 text-sky-700 border-sky-200";
    case "PENDING":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "FAILED":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
};

const formatBytes = (bytes) => {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const tenantLabel = (t) => {
  const name = t.businessTradingName || t.name || t.businessName || t.storeName || "Untitled Store";
  const slug = t.slug ? ` (${t.slug})` : "";
  return `${name}${slug}`;
};

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

// Re-scope coverage & product table whenever selected tenant changes
watch(effectiveTenantId, async (tid) => {
  await Promise.all([store.fetchCoverage(tid), loadProducts(0)]);
});

let searchTimer = null;
watch(productSearch, () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    loadProducts(0);
  }, 300);
});

onMounted(async () => {
  await Promise.all([
    store.fetchHealth(),
    store.fetchUsage(usageDays.value),
    store.fetchCoverage(""),
    store.fetchTenants(),
    loadProducts(0),
  ]);
});
</script>

<template>
  <DashboardPage>
    <div class="space-y-[2.4rem]">
      <!-- Header -->
      <div class="flex flex-wrap items-center justify-between gap-[1.6rem]">
        <div>
          <h1 class="text-[2.2rem] font-[700] text-slate-900">Vision Model &amp; Visual Search</h1>
          <p class="mt-[0.4rem] text-[1.4rem] text-slate-500">
            Monitor the local Gemma node, track search &amp; image embedding coverage, enqueue products, and inspect extracted visual properties.
          </p>
        </div>
        <div class="flex items-center gap-[1rem]">
          <NuxtLink
            to="/dashboard/schedulers"
            class="inline-flex items-center gap-[0.6rem] rounded-[8px] border border-slate-200 bg-white px-[1.4rem] py-[0.9rem] text-[1.3rem] font-[600] text-slate-700 hover:bg-slate-50"
          >
            <span class="material-symbols-outlined text-[1.8rem]">schedule</span>
            Scheduler Runs
          </NuxtLink>
          <button
            type="button"
            data-testid="vision-refresh-btn"
            :disabled="store.loadingHealth || store.loadingUsage || store.loadingCoverage"
            class="inline-flex items-center gap-[0.6rem] rounded-[8px] bg-slate-900 px-[1.6rem] py-[0.9rem] text-[1.3rem] font-[600] text-white hover:bg-slate-800 disabled:opacity-50"
            @click="refreshAll"
          >
            <span class="material-symbols-outlined text-[1.8rem]">refresh</span>
            Refresh
          </button>
        </div>
      </div>

      <!-- Tier 1: Node Health & Usage KPI Strip -->
      <div class="grid grid-cols-1 gap-[1.6rem] sm:grid-cols-2 xl:grid-cols-4">
        <div class="rounded-[12px] border border-slate-200 bg-white p-[2rem]" data-testid="vision-health-card">
          <div class="flex items-center justify-between">
            <span class="text-[1.2rem] font-[600] uppercase tracking-wider text-slate-500">Local Node</span>
            <span
              class="inline-flex items-center gap-[0.5rem] rounded-full px-[1rem] py-[0.3rem] text-[1.2rem] font-[600]"
              :class="
                store.health?.localNodeHealthy
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              "
              data-testid="vision-health-badge"
            >
              <span
                class="h-[0.7rem] w-[0.7rem] rounded-full"
                :class="store.health?.localNodeHealthy ? 'bg-emerald-500' : 'bg-rose-500'"
              />
              {{ store.loadingHealth ? "Checking..." : store.health?.localNodeHealthy ? "Online" : "Offline" }}
            </span>
          </div>
          <p class="mt-[1rem] truncate text-[1.4rem] font-[600] text-slate-900" :title="store.health?.localBaseUrl">
            {{ store.health?.localBaseUrl || "Not configured" }}
          </p>
          <p class="mt-[0.4rem] text-[1.2rem] text-slate-500">
            Vision: <span class="font-[600] text-slate-700">{{ store.health?.localVisionModel || "—" }}</span> ·
            Embed: <span class="font-[600] text-slate-700">{{ store.health?.localEmbeddingModel || "—" }}</span>
          </p>
        </div>

        <div class="rounded-[12px] border border-slate-200 bg-white p-[2rem]">
          <span class="text-[1.2rem] font-[600] uppercase tracking-wider text-slate-500">
            Total Calls ({{ usageDays }}d)
          </span>
          <p class="mt-[0.8rem] text-[2.6rem] font-[700] text-slate-900" data-testid="vision-total-calls">
            {{ store.usage?.totalCalls ?? 0 }}
          </p>
          <p class="mt-[0.4rem] text-[1.2rem] text-slate-500">
            Local: <span class="font-[600] text-slate-700">{{ store.usage?.localCalls ?? 0 }}</span> ·
            Avg latency: <span class="font-[600] text-slate-700">{{ store.usage?.averageLatencyMs ?? 0 }} ms</span>
          </p>
        </div>

        <div class="rounded-[12px] border border-slate-200 bg-white p-[2rem]">
          <span class="text-[1.2rem] font-[600] uppercase tracking-wider text-slate-500">Metadata Cache Hits</span>
          <p class="mt-[0.8rem] text-[2.6rem] font-[700] text-emerald-700" data-testid="vision-cache-hits">
            {{ store.usage?.cacheHits ?? 0 }}
          </p>
          <p class="mt-[0.4rem] text-[1.2rem] text-slate-500">
            Hit rate: <span class="font-[600] text-slate-700">{{ cacheHitRate }}</span> (ETag &amp; SHA-256)
          </p>
        </div>

        <div class="rounded-[12px] border border-slate-200 bg-white p-[2rem]">
          <span class="text-[1.2rem] font-[600] uppercase tracking-wider text-slate-500">Cloud Fallback Spend</span>
          <p class="mt-[0.8rem] text-[2.6rem] font-[700] text-slate-900" data-testid="vision-cloud-cost">
            {{ formattedCost }}
          </p>
          <p class="mt-[0.4rem] text-[1.2rem] text-slate-500">
            Fallback calls: <span class="font-[600] text-slate-700">{{ store.usage?.cloudFallbackCalls ?? 0 }}</span> ·
            Model: <span class="font-[600] text-slate-700">{{ store.health?.cloudFallbackModel || "—" }}</span>
          </p>
        </div>
      </div>

      <!-- Embedding Coverage Progress Strip -->
      <div class="rounded-[12px] border border-slate-200 bg-white p-[2.4rem]" data-testid="vision-coverage-card">
        <div class="flex flex-wrap items-center justify-between gap-[1.2rem] border-b border-slate-100 pb-[1.4rem]">
          <div>
            <h2 class="text-[1.7rem] font-[700] text-slate-900">
              Product Embedding Coverage
              <span v-if="effectiveTenantId" class="ml-[0.6rem] rounded bg-slate-100 px-[0.8rem] py-[0.2rem] text-[1.2rem] font-[600] text-slate-600">
                Store: {{ effectiveTenantId }}
              </span>
              <span v-else class="ml-[0.6rem] rounded bg-slate-100 px-[0.8rem] py-[0.2rem] text-[1.2rem] font-[600] text-slate-600">
                All Active Stores
              </span>
            </h2>
            <p class="mt-[0.2rem] text-[1.3rem] text-slate-500">
              Products tagged with search embeddings vs. product image embeddings, and how many remain for each.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-[0.8rem] text-[1.2rem] font-[600]">
            <button
              type="button"
              class="rounded-full border px-[1rem] py-[0.3rem]"
              :class="statusFilter === 'FULLY_INDEXED' ? 'border-emerald-500 bg-emerald-100 text-emerald-800' : 'border-emerald-200 bg-emerald-50 text-emerald-700'"
              @click="setStatusFilter('FULLY_INDEXED')"
            >
              Fully Indexed: {{ store.coverage?.fullyIndexed ?? 0 }}
            </button>
            <button
              type="button"
              class="rounded-full border px-[1rem] py-[0.3rem]"
              :class="statusFilter === 'TEXT_INDEXED' ? 'border-sky-500 bg-sky-100 text-sky-800' : 'border-sky-200 bg-sky-50 text-sky-700'"
              @click="setStatusFilter('TEXT_INDEXED')"
            >
              Text Only: {{ store.coverage?.textIndexed ?? 0 }}
            </button>
            <button
              type="button"
              class="rounded-full border px-[1rem] py-[0.3rem]"
              :class="statusFilter === 'PENDING' ? 'border-amber-500 bg-amber-100 text-amber-800' : 'border-amber-200 bg-amber-50 text-amber-700'"
              @click="setStatusFilter('PENDING')"
            >
              Pending: {{ store.coverage?.pending ?? 0 }}
            </button>
            <button
              type="button"
              class="rounded-full border px-[1rem] py-[0.3rem]"
              :class="statusFilter === 'FAILED' ? 'border-rose-500 bg-rose-100 text-rose-800' : 'border-rose-200 bg-rose-50 text-rose-700'"
              @click="setStatusFilter('FAILED')"
            >
              Failed: {{ store.coverage?.failed ?? 0 }}
            </button>
          </div>
        </div>

        <div class="mt-[2rem] grid grid-cols-1 gap-[2rem] md:grid-cols-2">
          <!-- Search Embeddings Coverage -->
          <div class="rounded-[10px] border border-slate-100 bg-slate-50/70 p-[1.8rem]" data-testid="vision-search-coverage">
            <div class="flex items-baseline justify-between">
              <span class="text-[1.4rem] font-[700] text-slate-800">Search Embeddings (Merchant + Combined)</span>
              <span class="text-[1.4rem] font-[700] text-indigo-700">{{ searchCoveragePct }}%</span>
            </div>
            <div class="mt-[1rem] flex items-baseline gap-[1.2rem]">
              <p class="text-[2.6rem] font-[700] text-slate-900">
                {{ (store.coverage?.withSearchEmbedding ?? 0).toLocaleString() }}
                <span class="text-[1.4rem] font-[500] text-slate-500">
                  / {{ (store.coverage?.totalActiveProducts ?? 0).toLocaleString() }} active products
                </span>
              </p>
            </div>
            <div class="mt-[1rem] h-[0.8rem] w-full overflow-hidden rounded-full bg-slate-200">
              <div class="h-full rounded-full bg-indigo-600 transition-all" :style="{ width: `${searchCoveragePct}%` }" />
            </div>
            <p class="mt-[0.8rem] text-[1.3rem] text-slate-600">
              Remaining without search embedding:
              <strong class="text-slate-900">{{ (store.coverage?.remainingSearchEmbedding ?? 0).toLocaleString() }}</strong>
            </p>
          </div>

          <!-- Product Image Embeddings Coverage -->
          <div class="rounded-[10px] border border-slate-100 bg-slate-50/70 p-[1.8rem]" data-testid="vision-image-coverage">
            <div class="flex items-baseline justify-between">
              <span class="text-[1.4rem] font-[700] text-slate-800">Product Image Embeddings (Vision Profile)</span>
              <span class="text-[1.4rem] font-[700] text-emerald-700">{{ imageCoveragePct }}%</span>
            </div>
            <div class="mt-[1rem] flex items-baseline gap-[1.2rem]">
              <p class="text-[2.6rem] font-[700] text-slate-900">
                {{ (store.coverage?.withImageEmbedding ?? 0).toLocaleString() }}
                <span class="text-[1.4rem] font-[500] text-slate-500">
                  / {{ (store.coverage?.totalActiveProductsWithImages ?? 0).toLocaleString() }} products with images
                </span>
              </p>
            </div>
            <div class="mt-[1rem] h-[0.8rem] w-full overflow-hidden rounded-full bg-slate-200">
              <div class="h-full rounded-full bg-emerald-600 transition-all" :style="{ width: `${imageCoveragePct}%` }" />
            </div>
            <p class="mt-[0.8rem] text-[1.3rem] text-slate-600">
              Remaining without image embedding:
              <strong class="text-slate-900">{{ (store.coverage?.remainingImageEmbedding ?? 0).toLocaleString() }}</strong>
            </p>
          </div>
        </div>
      </div>

      <!-- Main Grid: Backfill Controls + Configuration Summary -->
      <div class="grid grid-cols-1 gap-[2.4rem] lg:grid-cols-3">
        <!-- Backfill Card -->
        <div class="rounded-[12px] border border-slate-200 bg-white p-[2.4rem] lg:col-span-2">
          <div class="flex flex-wrap items-center justify-between gap-[1.2rem] border-b border-slate-100 pb-[1.6rem]">
            <div>
              <h2 class="text-[1.7rem] font-[700] text-slate-900">Catalog &amp; Single-Product Backfill</h2>
              <p class="mt-[0.3rem] text-[1.3rem] text-slate-500">
                Queue a store, all stores, or one specific product for local-only Gemma embedding and vision extraction.
              </p>
            </div>
            <button
              type="button"
              data-testid="vision-backfill-all-btn"
              :disabled="store.runningBackfill"
              class="rounded-[8px] border border-slate-300 bg-white px-[1.4rem] py-[0.8rem] text-[1.3rem] font-[600] text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              @click="confirmAllOpen = true"
            >
              Queue All Active Stores
            </button>
          </div>

          <div class="mt-[2rem] space-y-[1.6rem]">
            <div class="grid grid-cols-1 gap-[1.6rem] md:grid-cols-2">
              <div>
                <label class="mb-[0.6rem] block text-[1.3rem] font-[600] text-slate-700">
                  Search &amp; Select Store
                </label>
                <SearchableSelectInput
                  v-model="selectedTenantId"
                  :options="tenantOptions"
                  :remote-search="true"
                  :loading="store.loadingTenants"
                  placeholder="All stores (or pick one)..."
                  search-placeholder="Search stores by name, slug, or code..."
                  data-testid="vision-tenant-select"
                  @search="handleTenantSearch"
                />
              </div>

              <div>
                <label class="mb-[0.6rem] block text-[1.3rem] font-[600] text-slate-700">
                  Or Enter Tenant ID Directly
                </label>
                <input
                  v-model="manualTenantId"
                  type="text"
                  placeholder="e.g. 67de98edb0b9893f1580cfe5"
                  data-testid="vision-tenant-id-input"
                  class="w-full rounded-[8px] border border-slate-200 px-[1.2rem] py-[0.9rem] text-[1.4rem] text-slate-900 focus:border-slate-500 focus:outline-none"
                />
              </div>
            </div>

            <!-- Enqueue Specific Product Row -->
            <div class="rounded-[10px] border border-slate-100 bg-slate-50 p-[1.4rem]">
              <label class="mb-[0.6rem] block text-[1.3rem] font-[600] text-slate-700">
                Enqueue a Specific Product
              </label>
              <div class="flex flex-wrap items-center gap-[1rem]">
                <input
                  v-model="singleProductId"
                  type="text"
                  placeholder="Enter Product ID (requires store selected above)..."
                  data-testid="vision-single-product-input"
                  class="min-w-[24rem] flex-1 rounded-[8px] border border-slate-200 bg-white px-[1.2rem] py-[0.9rem] text-[1.4rem] text-slate-900 focus:border-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  data-testid="vision-enqueue-product-btn"
                  :disabled="store.runningBackfill || !effectiveTenantId || !singleProductId.trim()"
                  class="inline-flex items-center gap-[0.6rem] rounded-[8px] border border-slate-300 bg-white px-[1.5rem] py-[0.9rem] text-[1.3rem] font-[600] text-slate-900 hover:bg-slate-100 disabled:opacity-50"
                  @click="handleSingleProductEnqueue()"
                >
                  <span class="material-symbols-outlined text-[1.8rem]">add_task</span>
                  Enqueue Product
                </button>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-[1.2rem]">
              <button
                type="button"
                data-testid="vision-backfill-tenant-btn"
                :disabled="store.runningBackfill || !effectiveTenantId"
                class="inline-flex items-center gap-[0.6rem] rounded-[8px] bg-slate-900 px-[1.8rem] py-[1rem] text-[1.4rem] font-[600] text-white hover:bg-slate-800 disabled:opacity-50"
                @click="handleTenantBackfill"
              >
                <span class="material-symbols-outlined text-[1.8rem]">play_arrow</span>
                {{ store.runningBackfill ? "Queueing..." : "Run Tenant Backfill" }}
              </button>
              <button
                type="button"
                data-testid="vision-process-batch-btn"
                :disabled="store.processingBatch || !store.health?.localNodeHealthy"
                class="inline-flex items-center gap-[0.6rem] rounded-[8px] border border-slate-300 bg-white px-[1.6rem] py-[1rem] text-[1.4rem] font-[600] text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                @click="handleProcessBatchNow"
              >
                <span class="material-symbols-outlined text-[1.8rem]">bolt</span>
                {{ store.processingBatch ? "Processing..." : "Process Pending Batch Now" }}
              </button>
            </div>

            <div
              v-if="store.lastBackfillResult"
              data-testid="vision-backfill-result"
              class="rounded-[10px] border border-emerald-200 bg-emerald-50 p-[1.4rem] text-[1.3rem] text-emerald-900"
            >
              <p class="font-[700]">
                {{ store.lastBackfillResult.scope === "process" ? "Batch Processed" : "Backfill Enqueued" }}
              </p>
              <p v-if="store.lastBackfillResult.scope === 'tenant'" class="mt-[0.3rem]">
                Tenant <code>{{ store.lastBackfillResult.tenantId }}</code> —
                <strong>{{ store.lastBackfillResult.queuedProducts }}</strong> product(s) queued for background indexing.
              </p>
              <p v-else-if="store.lastBackfillResult.scope === 'product'" class="mt-[0.3rem]">
                Product <strong>{{ store.lastBackfillResult.productName || store.lastBackfillResult.productId }}</strong>
                (<code>{{ store.lastBackfillResult.productId }}</code>) queued as <strong>{{ store.lastBackfillResult.status }}</strong>.
              </p>
              <p v-else-if="store.lastBackfillResult.scope === 'process'" class="mt-[0.3rem]">
                Processed <strong>{{ store.lastBackfillResult.processedProducts }}</strong> queued product(s) on the local Gemma node.
              </p>
              <p v-else class="mt-[0.3rem]">
                Scanned <strong>{{ store.lastBackfillResult.tenantsScanned }}</strong> active store(s) and queued
                <strong>{{ store.lastBackfillResult.queuedProducts }}</strong> product(s).
              </p>
            </div>
          </div>
        </div>

        <!-- Usage Window & Runtime Config -->
        <div class="rounded-[12px] border border-slate-200 bg-white p-[2.4rem]">
          <h2 class="text-[1.7rem] font-[700] text-slate-900">Runtime Configuration</h2>
          <p class="mt-[0.3rem] text-[1.3rem] text-slate-500">
            Active visual search settings reported by the backend.
          </p>

          <div class="mt-[1.6rem] flex items-center gap-[0.6rem]">
            <span class="text-[1.2rem] font-[600] text-slate-500">Usage window:</span>
            <button
              v-for="d in [1, 7, 30, 90]"
              :key="d"
              type="button"
              class="rounded-[6px] px-[0.9rem] py-[0.4rem] text-[1.2rem] font-[600]"
              :class="
                usageDays === d
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              "
              @click="onDaysChange(d)"
            >
              {{ d }}d
            </button>
          </div>

          <dl class="mt-[2rem] space-y-[1.2rem] text-[1.3rem]">
            <div class="flex items-center justify-between border-b border-slate-100 pb-[0.8rem]">
              <dt class="text-slate-500">Feature Enabled</dt>
              <dd class="font-[600] text-slate-900">{{ store.health?.enabled ? "Yes" : "No" }}</dd>
            </div>
            <div class="flex items-center justify-between border-b border-slate-100 pb-[0.8rem]">
              <dt class="text-slate-500">Vision Model</dt>
              <dd class="font-[600] text-slate-900">{{ store.health?.localVisionModel || "—" }}</dd>
            </div>
            <div class="flex items-center justify-between border-b border-slate-100 pb-[0.8rem]">
              <dt class="text-slate-500">Embedding Model</dt>
              <dd class="font-[600] text-slate-900">{{ store.health?.localEmbeddingModel || "—" }}</dd>
            </div>
            <div class="flex items-center justify-between border-b border-slate-100 pb-[0.8rem]">
              <dt class="text-slate-500">Cloud Fallback</dt>
              <dd class="font-[600] text-slate-900">
                {{ store.health?.cloudFallbackConfigured ? store.health?.cloudFallbackModel : "Disabled" }}
              </dd>
            </div>
            <div class="flex items-center justify-between">
              <dt class="text-slate-500">Down-Alert Cooldown</dt>
              <dd class="font-[600] text-slate-900">{{ store.health?.alertCooldownMinutes ?? 30 }} min</dd>
            </div>
          </dl>
        </div>
      </div>

      <!-- Indexed Products Explorer Table -->
      <div class="rounded-[12px] border border-slate-200 bg-white p-[2.4rem]" data-testid="vision-products-table-card">
        <div class="flex flex-wrap items-center justify-between gap-[1.2rem] border-b border-slate-100 pb-[1.6rem]">
          <div>
            <h2 class="text-[1.7rem] font-[700] text-slate-900">Indexed Products &amp; Extracted Image Properties</h2>
            <p class="mt-[0.2rem] text-[1.3rem] text-slate-500">
              Click <strong>Inspect</strong> on any product to view the exact visual properties, colors, tags, and metadata extracted by Gemma.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-[1rem]">
            <input
              v-model="productSearch"
              type="text"
              placeholder="Search name, product ID, type, or tag..."
              data-testid="vision-products-search"
              class="w-[26rem] rounded-[8px] border border-slate-200 px-[1.2rem] py-[0.8rem] text-[1.3rem] text-slate-900 focus:border-slate-500 focus:outline-none"
            />
            <select
              v-model="statusFilter"
              class="rounded-[8px] border border-slate-200 bg-white px-[1.2rem] py-[0.8rem] text-[1.3rem] text-slate-800 focus:border-slate-500 focus:outline-none"
              @change="loadProducts(0)"
            >
              <option value="">All Statuses</option>
              <option value="FULLY_INDEXED">Fully Indexed</option>
              <option value="TEXT_INDEXED">Text Only</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>
        </div>

        <div class="mt-[1.6rem] overflow-x-auto">
          <table class="w-full text-left text-[1.3rem]">
            <thead>
              <tr class="border-b border-slate-200 text-[1.2rem] font-[700] uppercase tracking-wider text-slate-500">
                <th class="py-[1rem] pr-[1.2rem]">Product</th>
                <th class="px-[1rem] py-[1rem]">Status</th>
                <th class="px-[1rem] py-[1rem]">Search Embed</th>
                <th class="px-[1rem] py-[1rem]">Image Embed</th>
                <th class="px-[1rem] py-[1rem]">Detected Type &amp; Colors</th>
                <th class="py-[1rem] pl-[1rem] text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="store.loadingProducts">
                <td colspan="6" class="py-[3rem] text-center text-slate-500">Loading indexed products...</td>
              </tr>
              <tr v-else-if="store.indexedProducts.length === 0">
                <td colspan="6" class="py-[3rem] text-center text-slate-500">
                  No indexed product records match the current filter.
                </td>
              </tr>
              <tr
                v-for="row in store.indexedProducts"
                v-else
                :key="row.id || row.productId"
                class="border-b border-slate-100 hover:bg-slate-50/70"
              >
                <td class="py-[1.2rem] pr-[1.2rem]">
                  <div class="flex items-center gap-[1rem]">
                    <img
                      v-if="row.primaryImageUrl"
                      :src="row.primaryImageUrl"
                      :alt="row.productName"
                      class="h-[4rem] w-[4rem] rounded-[6px] border border-slate-200 object-cover"
                    />
                    <div v-else class="flex h-[4rem] w-[4rem] items-center justify-center rounded-[6px] bg-slate-100 text-slate-400">
                      <span class="material-symbols-outlined text-[2rem]">image_not_supported</span>
                    </div>
                    <div>
                      <p class="font-[600] text-slate-900">{{ row.productName || "Untitled Product" }}</p>
                      <p class="font-mono text-[1.1rem] text-slate-500">{{ row.productId }}</p>
                    </div>
                  </div>
                </td>
                <td class="px-[1rem] py-[1.2rem]">
                  <span class="inline-block rounded-full border px-[0.9rem] py-[0.2rem] text-[1.1rem] font-[600]" :class="statusBadgeClass(row.status)">
                    {{ row.status }}
                  </span>
                  <p v-if="row.lastError" class="mt-[0.3rem] max-w-[20rem] truncate text-[1.1rem] text-rose-600" :title="row.lastError">
                    {{ row.lastError }}
                  </p>
                </td>
                <td class="px-[1rem] py-[1.2rem]">
                  <span v-if="row.hasSearchEmbedding" class="font-[700] text-emerald-700">✓ Tagged</span>
                  <span v-else class="text-slate-400">— Pending</span>
                </td>
                <td class="px-[1rem] py-[1.2rem]">
                  <span v-if="row.hasImageEmbedding" class="font-[700] text-emerald-700">✓ Tagged</span>
                  <span v-else class="text-slate-400">— Pending</span>
                </td>
                <td class="px-[1rem] py-[1.2rem]">
                  <p class="font-[600] capitalize text-slate-800">{{ row.itemType || "—" }}</p>
                  <div v-if="row.dominantColors?.length" class="mt-[0.3rem] flex flex-wrap gap-[0.4rem]">
                    <span
                      v-for="color in row.dominantColors"
                      :key="color"
                      class="rounded bg-slate-100 px-[0.6rem] py-[0.1rem] text-[1.1rem] capitalize text-slate-700"
                    >
                      {{ color }}
                    </span>
                  </div>
                </td>
                <td class="py-[1.2rem] pl-[1rem] text-right">
                  <div class="inline-flex items-center gap-[0.6rem]">
                    <button
                      type="button"
                      data-testid="vision-inspect-product-btn"
                      class="rounded-[6px] border border-slate-200 bg-white px-[1rem] py-[0.5rem] text-[1.2rem] font-[600] text-slate-800 hover:bg-slate-100"
                      @click="openProductDetail(row)"
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      class="rounded-[6px] border border-slate-200 bg-white px-[1rem] py-[0.5rem] text-[1.2rem] font-[600] text-slate-700 hover:bg-slate-100"
                      :disabled="store.runningBackfill"
                      @click="requestReenqueueConfirm(row.tenantId, row.productId, row.productName)"
                    >
                      Re-enqueue
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div
          v-if="store.productPagination.totalPages > 1"
          class="mt-[1.6rem] flex items-center justify-between border-t border-slate-100 pt-[1.4rem] text-[1.3rem] text-slate-600"
        >
          <span>
            Page {{ store.productPagination.page + 1 }} of {{ store.productPagination.totalPages }}
            ({{ store.productPagination.total.toLocaleString() }} records)
          </span>
          <div class="flex items-center gap-[0.8rem]">
            <button
              type="button"
              :disabled="store.productPagination.page <= 0"
              class="rounded-[6px] border border-slate-200 px-[1.2rem] py-[0.5rem] font-[600] disabled:opacity-40"
              @click="loadProducts(store.productPagination.page - 1)"
            >
              Previous
            </button>
            <button
              type="button"
              :disabled="store.productPagination.page + 1 >= store.productPagination.totalPages"
              class="rounded-[6px] border border-slate-200 px-[1.2rem] py-[0.5rem] font-[600] disabled:opacity-40"
              @click="loadProducts(store.productPagination.page + 1)"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <!-- Product Extracted Visual Profile Drawer -->
      <div
        v-if="detailDrawerOpen"
        class="fixed inset-0 z-[110] flex justify-end bg-black/40"
        @click.self="detailDrawerOpen = false"
      >
        <div class="flex h-full w-full max-w-[54rem] flex-col bg-white shadow-2xl" data-testid="vision-product-detail-drawer">
          <div class="flex items-center justify-between border-b border-slate-200 px-[2.4rem] py-[1.8rem]">
            <div>
              <h3 class="text-[1.8rem] font-[700] text-slate-900">
                {{ store.selectedProductDetail?.productName || "Product Visual Profile" }}
              </h3>
              <p v-if="store.selectedProductDetail" class="font-mono text-[1.2rem] text-slate-500">
                {{ store.selectedProductDetail.productId }} · Tenant {{ store.selectedProductDetail.tenantId }}
              </p>
            </div>
            <button
              type="button"
              class="rounded-full p-[0.6rem] text-slate-500 hover:bg-slate-100"
              @click="detailDrawerOpen = false"
            >
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>

          <div class="flex-1 space-y-[2rem] overflow-y-auto p-[2.4rem]">
            <div v-if="store.loadingDetail" class="py-[4rem] text-center text-[1.4rem] text-slate-500">
              Loading extracted properties...
            </div>
            <template v-else-if="store.selectedProductDetail">
              <!-- Image + Status + Re-enqueue -->
              <div class="flex items-start gap-[1.6rem]">
                <img
                  v-if="store.selectedProductDetail.primaryImageUrl"
                  :src="store.selectedProductDetail.primaryImageUrl"
                  :alt="store.selectedProductDetail.productName"
                  class="h-[10rem] w-[10rem] rounded-[10px] border border-slate-200 object-cover"
                />
                <div class="flex-1 space-y-[0.8rem]">
                  <span
                    class="inline-block rounded-full border px-[1rem] py-[0.3rem] text-[1.2rem] font-[600]"
                    :class="statusBadgeClass(store.selectedProductDetail.status)"
                  >
                    {{ store.selectedProductDetail.status }}
                  </span>
                  <div class="flex flex-wrap gap-[0.6rem] text-[1.2rem]">
                    <span class="rounded bg-indigo-50 px-[0.8rem] py-[0.3rem] font-[600] text-indigo-700">
                      Merchant Embed: {{ store.selectedProductDetail.merchantEmbeddingDim }}d
                    </span>
                    <span class="rounded bg-emerald-50 px-[0.8rem] py-[0.3rem] font-[600] text-emerald-700">
                      Visual Embed: {{ store.selectedProductDetail.visualEmbeddingDim }}d
                    </span>
                    <span class="rounded bg-slate-100 px-[0.8rem] py-[0.3rem] font-[600] text-slate-700">
                      Combined: {{ store.selectedProductDetail.combinedEmbeddingDim }}d
                    </span>
                  </div>
                  <button
                    type="button"
                    class="inline-flex items-center gap-[0.5rem] rounded-[8px] bg-slate-900 px-[1.4rem] py-[0.7rem] text-[1.2rem] font-[600] text-white hover:bg-slate-800"
                    :disabled="store.runningBackfill"
                    @click="requestReenqueueConfirm(store.selectedProductDetail.tenantId, store.selectedProductDetail.productId, store.selectedProductDetail.productName)"
                  >
                    <span class="material-symbols-outlined text-[1.6rem]">refresh</span>
                    Re-enqueue This Product
                  </button>
                </div>
              </div>

              <!-- Indexing Error / Warning Banner -->
              <div
                v-if="store.selectedProductDetail.lastError"
                data-testid="vision-product-detail-error"
                class="rounded-[10px] border p-[1.6rem]"
                :class="store.selectedProductDetail.status === 'FAILED'
                  ? 'border-rose-200 bg-rose-50 text-rose-900'
                  : 'border-amber-200 bg-amber-50 text-amber-900'"
              >
                <div class="flex items-center justify-between gap-[1rem]">
                  <div class="flex items-center gap-[0.6rem] text-[1.4rem] font-[700]">
                    <span class="material-symbols-outlined text-[1.8rem]">
                      {{ store.selectedProductDetail.status === 'FAILED' ? 'error' : 'warning' }}
                    </span>
                    <span>{{ store.selectedProductDetail.status === 'FAILED' ? 'Indexing Error' : 'Image Indexing Warning' }}</span>
                  </div>
                  <span
                    v-if="store.selectedProductDetail.retryCount"
                    class="rounded-full bg-white/80 px-[0.9rem] py-[0.2rem] text-[1.1rem] font-[600]"
                  >
                    Retries: {{ store.selectedProductDetail.retryCount }}
                  </span>
                </div>
                <p class="mt-[0.8rem] whitespace-pre-wrap break-words font-mono text-[1.2rem] leading-relaxed">
                  {{ store.selectedProductDetail.lastError }}
                </p>
                <div class="mt-[0.8rem] flex flex-wrap items-center gap-x-[1.6rem] gap-y-[0.4rem] text-[1.1rem] opacity-80">
                  <span v-if="store.selectedProductDetail.lastRetryAt || store.selectedProductDetail.updatedAt">
                    Last retry:
                    <strong class="font-[600]">{{ formatDateTime(store.selectedProductDetail.lastRetryAt || store.selectedProductDetail.updatedAt) }}</strong>
                  </span>
                  <span v-if="store.selectedProductDetail.primaryImageUrl" class="break-all">
                    Image URL: <span class="font-mono">{{ store.selectedProductDetail.primaryImageUrl }}</span>
                  </span>
                </div>
              </div>

              <!-- Extracted Visual Profile -->
              <div class="rounded-[10px] border border-slate-200 p-[1.8rem]">
                <h4 class="text-[1.5rem] font-[700] text-slate-900">Extracted Image Properties</h4>
                <div v-if="!store.selectedProductDetail.visualProfile" class="mt-[1rem] text-[1.3rem] text-slate-500">
                  No image properties extracted yet (product may still be pending or has no image).
                </div>
                <div v-else class="mt-[1.4rem] space-y-[1.4rem] text-[1.3rem]">
                  <p v-if="store.selectedProductDetail.visualProfile.visualSummary" class="rounded-[8px] bg-slate-50 p-[1.2rem] text-slate-800">
                    {{ store.selectedProductDetail.visualProfile.visualSummary }}
                  </p>

                  <dl class="grid grid-cols-2 gap-[1.2rem]">
                    <div>
                      <dt class="text-[1.1rem] font-[600] uppercase text-slate-400">Item Type</dt>
                      <dd class="mt-[0.2rem] font-[600] capitalize text-slate-900">
                        {{ store.selectedProductDetail.visualProfile.itemType || "—" }}
                      </dd>
                    </div>
                    <div>
                      <dt class="text-[1.1rem] font-[600] uppercase text-slate-400">Category</dt>
                      <dd class="mt-[0.2rem] font-[600] capitalize text-slate-900">
                        {{ store.selectedProductDetail.visualProfile.category || "—" }}
                      </dd>
                    </div>
                    <div>
                      <dt class="text-[1.1rem] font-[600] uppercase text-slate-400">Material</dt>
                      <dd class="mt-[0.2rem] font-[600] capitalize text-slate-900">
                        {{ store.selectedProductDetail.visualProfile.material || "—" }}
                      </dd>
                    </div>
                    <div>
                      <dt class="text-[1.1rem] font-[600] uppercase text-slate-400">Pattern / Style</dt>
                      <dd class="mt-[0.2rem] font-[600] capitalize text-slate-900">
                        {{ store.selectedProductDetail.visualProfile.pattern || "—" }} /
                        {{ store.selectedProductDetail.visualProfile.style || "—" }}
                      </dd>
                    </div>
                  </dl>

                  <div v-if="store.selectedProductDetail.visualProfile.dominantColors?.length">
                    <span class="block text-[1.1rem] font-[600] uppercase text-slate-400">Dominant Colors</span>
                    <div class="mt-[0.5rem] flex flex-wrap gap-[0.6rem]">
                      <span
                        v-for="color in store.selectedProductDetail.visualProfile.dominantColors"
                        :key="color"
                        class="rounded-full border border-slate-200 bg-white px-[1rem] py-[0.3rem] text-[1.2rem] font-[600] capitalize text-slate-800"
                      >
                        {{ color }}
                      </span>
                    </div>
                  </div>

                  <div v-if="store.selectedProductDetail.visualProfile.distinctiveFeatures?.length">
                    <span class="block text-[1.1rem] font-[600] uppercase text-slate-400">Distinctive Features</span>
                    <ul class="mt-[0.5rem] list-disc space-y-[0.3rem] pl-[1.8rem] text-slate-700">
                      <li v-for="feat in store.selectedProductDetail.visualProfile.distinctiveFeatures" :key="feat">
                        {{ feat }}
                      </li>
                    </ul>
                  </div>

                  <div v-if="store.selectedProductDetail.visualProfile.searchTags?.length">
                    <span class="block text-[1.1rem] font-[600] uppercase text-slate-400">Search Tags</span>
                    <div class="mt-[0.5rem] flex flex-wrap gap-[0.5rem]">
                      <span
                        v-for="tag in store.selectedProductDetail.visualProfile.searchTags"
                        :key="tag"
                        class="rounded bg-indigo-50 px-[0.8rem] py-[0.3rem] text-[1.2rem] font-[600] text-indigo-700"
                      >
                        #{{ tag }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Image Metadata & Cache Key -->
              <div v-if="store.selectedProductDetail.imageMetadata" class="rounded-[10px] border border-slate-200 p-[1.8rem] text-[1.3rem]">
                <h4 class="text-[1.4rem] font-[700] text-slate-900">Image Metadata &amp; Cache Key</h4>
                <dl class="mt-[1rem] space-y-[0.6rem]">
                  <div class="flex justify-between">
                    <dt class="text-slate-500">Dimensions</dt>
                    <dd class="font-[600] text-slate-900">
                      {{ store.selectedProductDetail.imageMetadata.width || "?" }} × {{ store.selectedProductDetail.imageMetadata.height || "?" }}
                    </dd>
                  </div>
                  <div class="flex justify-between">
                    <dt class="text-slate-500">Size / MIME</dt>
                    <dd class="font-[600] text-slate-900">
                      {{ formatBytes(store.selectedProductDetail.imageMetadata.byteSize) }} · {{ store.selectedProductDetail.imageMetadata.mimeType || "—" }}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-slate-500">Cache Key</dt>
                    <dd class="mt-[0.2rem] break-all font-mono text-[1.1rem] text-slate-700">
                      {{ store.selectedProductDetail.imageCacheKey || "—" }}
                    </dd>
                  </div>
                </dl>
              </div>

              <!-- Merchant Text Snapshot -->
              <div v-if="store.selectedProductDetail.merchantText" class="rounded-[10px] border border-slate-200 p-[1.8rem] text-[1.3rem]">
                <h4 class="text-[1.4rem] font-[700] text-slate-900">Merchant Fields Snapshot (Search Embedding Input)</h4>
                <p class="mt-[0.8rem] whitespace-pre-wrap text-[1.2rem] text-slate-600">
                  {{ store.selectedProductDetail.merchantText }}
                </p>
              </div>
            </template>
          </div>
        </div>
      </div>

      <!-- Confirm Single-Product Re-enqueue Modal -->
      <div
        v-if="confirmReenqueueTarget"
        class="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-[1.6rem]"
        data-testid="vision-confirm-reenqueue-modal"
      >
        <div class="w-full max-w-[44rem] rounded-[12px] bg-white p-[2.4rem] shadow-xl">
          <h3 class="text-[1.8rem] font-[700] text-slate-900">Re-enqueue Product for Indexing?</h3>
          <p class="mt-[0.8rem] text-[1.4rem] text-slate-600">
            This will reset
            <strong>{{ confirmReenqueueTarget.productName || confirmReenqueueTarget.productId }}</strong>
            (<code>{{ confirmReenqueueTarget.productId }}</code>) to <strong>PENDING</strong> and queue it for fresh Gemma vision and search embedding processing.
          </p>
          <div class="mt-[2rem] flex justify-end gap-[1rem]">
            <button
              type="button"
              class="rounded-[8px] border border-slate-200 px-[1.4rem] py-[0.8rem] text-[1.3rem] font-[600] text-slate-700 hover:bg-slate-50"
              @click="confirmReenqueueTarget = null"
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="vision-confirm-reenqueue-btn"
              class="rounded-[8px] bg-slate-900 px-[1.6rem] py-[0.8rem] text-[1.3rem] font-[600] text-white hover:bg-slate-800"
              @click="confirmSingleProductEnqueue"
            >
              Confirm Re-enqueue
            </button>
          </div>
        </div>
      </div>

      <!-- Confirm All-Tenants Backfill Modal -->
      <div
        v-if="confirmAllOpen"
        class="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-[1.6rem]"
      >
        <div class="w-full max-w-[44rem] rounded-[12px] bg-white p-[2.4rem] shadow-xl">
          <h3 class="text-[1.8rem] font-[700] text-slate-900">Queue All Active Stores?</h3>
          <p class="mt-[0.8rem] text-[1.4rem] text-slate-600">
            This will scan every active store and enqueue all unindexed products for local-only Gemma embedding and vision indexing on the background worker.
          </p>
          <div class="mt-[2rem] flex justify-end gap-[1rem]">
            <button
              type="button"
              class="rounded-[8px] border border-slate-200 px-[1.4rem] py-[0.8rem] text-[1.3rem] font-[600] text-slate-700 hover:bg-slate-50"
              @click="confirmAllOpen = false"
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="vision-confirm-all-btn"
              class="rounded-[8px] bg-slate-900 px-[1.6rem] py-[0.8rem] text-[1.3rem] font-[600] text-white hover:bg-slate-800"
              @click="handleAllBackfill"
            >
              Confirm &amp; Queue All
            </button>
          </div>
        </div>
      </div>
    </div>
  </DashboardPage>
</template>
