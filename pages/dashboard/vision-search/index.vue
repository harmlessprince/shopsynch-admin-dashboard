<script setup>
import { ref, computed, onMounted } from "vue";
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
const tenantFilter = ref("");
const confirmAllOpen = ref(false);

const effectiveTenantId = computed(() => {
  return (manualTenantId.value || selectedTenantId.value || "").trim();
});

const filteredTenants = computed(() => {
  const q = tenantFilter.value.trim().toLowerCase();
  if (!q) return store.tenants;
  return store.tenants.filter((t) => {
    const name = (t.businessTradingName || t.name || t.businessName || t.storeName || "").toLowerCase();
    const slug = (t.slug || "").toLowerCase();
    const id = (t.id || t.tenantId || "").toLowerCase();
    return name.includes(q) || slug.includes(q) || id.includes(q);
  });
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

const refreshAll = async () => {
  await Promise.all([
    store.fetchHealth(),
    store.fetchUsage(usageDays.value),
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
  }
};

const handleAllBackfill = async () => {
  confirmAllOpen.value = false;
  const res = await store.enqueueAllTenantsBackfill();
  if (res?.status) {
    toastStore.success(
      `Scanned ${res.data?.tenantsScanned ?? 0} active store(s) and queued ${res.data?.queuedProducts ?? 0} product(s).`,
    );
  }
};

const handleProcessBatchNow = async () => {
  const res = await store.processPendingBatchNow(usageDays.value);
  if (res?.status) {
    toastStore.success(`Processed ${res.data?.processedProducts ?? 0} queued product(s) on local Gemma node.`);
  }
};

const tenantLabel = (t) => {
  const name = t.businessTradingName || t.name || t.businessName || t.storeName || "Untitled Store";
  const slug = t.slug ? ` (${t.slug})` : "";
  return `${name}${slug}`;
};

onMounted(async () => {
  await Promise.all([
    store.fetchHealth(),
    store.fetchUsage(usageDays.value),
    store.fetchTenants(),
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
            Monitor the local Gemma vision/embedding node, track cloud fallback spend, and manage catalog indexing backfills.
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
            :disabled="store.loadingHealth || store.loadingUsage"
            class="inline-flex items-center gap-[0.6rem] rounded-[8px] bg-slate-900 px-[1.6rem] py-[0.9rem] text-[1.3rem] font-[600] text-white hover:bg-slate-800 disabled:opacity-50"
            @click="refreshAll"
          >
            <span class="material-symbols-outlined text-[1.8rem]">refresh</span>
            Refresh
          </button>
        </div>
      </div>

      <!-- KPI Strip -->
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

      <!-- Main Grid: Backfill Controls + Configuration Summary -->
      <div class="grid grid-cols-1 gap-[2.4rem] lg:grid-cols-3">
        <!-- Backfill Card -->
        <div class="rounded-[12px] border border-slate-200 bg-white p-[2.4rem] lg:col-span-2">
          <div class="flex flex-wrap items-center justify-between gap-[1.2rem] border-b border-slate-100 pb-[1.6rem]">
            <div>
              <h2 class="text-[1.7rem] font-[700] text-slate-900">Catalog Indexing Backfill</h2>
              <p class="mt-[0.3rem] text-[1.3rem] text-slate-500">
                Queue active products for local-only Gemma embedding and vision extraction on the background worker.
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
            <div>
              <label class="mb-[0.6rem] block text-[1.3rem] font-[600] text-slate-700">
                Filter &amp; Select Store
              </label>
              <input
                v-model="tenantFilter"
                type="text"
                placeholder="Filter stores by name, slug, or tenant ID..."
                data-testid="vision-tenant-filter"
                class="mb-[1rem] w-full rounded-[8px] border border-slate-200 px-[1.2rem] py-[0.9rem] text-[1.4rem] text-slate-900 focus:border-slate-500 focus:outline-none"
              />
              <select
                v-model="selectedTenantId"
                data-testid="vision-tenant-select"
                class="w-full rounded-[8px] border border-slate-200 bg-white px-[1.2rem] py-[0.9rem] text-[1.4rem] text-slate-900 focus:border-slate-500 focus:outline-none"
              >
                <option value="">— Select a store ({{ filteredTenants.length }} loaded) —</option>
                <option
                  v-for="tenant in filteredTenants"
                  :key="tenant.id || tenant.tenantId"
                  :value="tenant.id || tenant.tenantId"
                >
                  {{ tenantLabel(tenant) }}
                </option>
              </select>
            </div>

            <div>
              <label class="mb-[0.6rem] block text-[1.3rem] font-[600] text-slate-700">
                Or Enter Tenant ID Directly
              </label>
              <input
                v-model="manualTenantId"
                type="text"
                placeholder="e.g. 671f..."
                data-testid="vision-tenant-id-input"
                class="w-full rounded-[8px] border border-slate-200 px-[1.2rem] py-[0.9rem] text-[1.4rem] text-slate-900 focus:border-slate-500 focus:outline-none"
              />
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
              <span v-if="effectiveTenantId" class="text-[1.2rem] text-slate-500">
                Target tenant: <code class="rounded bg-slate-100 px-[0.6rem] py-[0.2rem] text-slate-800">{{ effectiveTenantId }}</code>
              </span>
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
