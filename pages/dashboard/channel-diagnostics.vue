<script setup>
import { computed, onMounted, ref } from "vue";
import { useAdminChannelDiagnosticsStore } from "~/stores/adminChannelDiagnostics.store.js";
import { formatDate } from "~/utils/helpers.js";

definePageMeta({
  layout: "dashboard",
  middleware: "auth-middleware",
  name: "dashboard-channel-diagnostics",
});

const store = useAdminChannelDiagnosticsStore();
const activeFilter = ref("ALL"); // ALL | MERCHANT | CUSTOMER | WARNINGS
const expandedKey = ref(null);

const channels = computed(() => store.snapshot?.channels || []);

const warningCount = computed(
  () => channels.value.filter((item) => Array.isArray(item.warnings) && item.warnings.length > 0).length,
);

const healthyCount = computed(() => channels.value.length - warningCount.value);

const filteredChannels = computed(() => {
  if (activeFilter.value === "MERCHANT") {
    return channels.value.filter((item) => item.scope === "MERCHANT");
  }
  if (activeFilter.value === "CUSTOMER") {
    return channels.value.filter((item) => item.scope === "CUSTOMER");
  }
  if (activeFilter.value === "WARNINGS") {
    return channels.value.filter((item) => Array.isArray(item.warnings) && item.warnings.length > 0);
  }
  return channels.value;
});

function rowKey(item) {
  return `${item.scope}:${item.channel}`;
}

function toggleExpanded(item) {
  const key = rowKey(item);
  expandedKey.value = expandedKey.value === key ? null : key;
}

function formatTimestamp(value) {
  if (!value) return "No events recorded";
  return formatDate(value, "DD MMM YYYY, HH:mm");
}

onMounted(() => store.fetchStatus());
</script>

<template>
  <div class="flex flex-col gap-[2rem]">
    <!-- Tier 1: Header & Summary KPIs -->
    <section class="flex flex-wrap items-center justify-between gap-[1.2rem] rounded-[8px] bg-white p-[2rem] shadow-sm">
      <div>
        <div class="flex items-center gap-[1rem]">
          <h1 class="text-[2rem] font-[700] text-slate-900">Channel diagnostics</h1>
          <span
            v-if="store.snapshot?.applicationMode"
            :class="store.snapshot.applicationMode === 'live' ? 'bg-[#B5F9B4] text-[#166534]' : 'bg-[#FFF9C5] text-[#92400E]'"
            class="inline-flex items-center rounded-full px-[1rem] py-[0.2rem] text-[1.2rem] font-[600] uppercase"
          >
            app.mode: {{ store.snapshot.applicationMode }}
          </span>
        </div>
        <p class="mt-[0.4rem] text-[1.4rem] text-slate-600">
          Super-admin status across merchant and customer WhatsApp, Instagram, and Telegram channels. Keys and secrets are redacted.
        </p>
      </div>
      <div class="flex items-center gap-[1.2rem]">
        <span v-if="store.snapshot?.checkedAt" class="text-[1.2rem] text-slate-500">
          Checked: {{ formatTimestamp(store.snapshot.checkedAt) }}
        </span>
        <BaseButton radius="8px" variant="outline" :loading="store.loading" @click="store.fetchStatus()">
          Refresh
        </BaseButton>
      </div>
    </section>

    <AppAlert v-if="store.loadError" tone="danger">{{ store.loadError }}</AppAlert>

    <section v-if="store.snapshot" class="grid grid-cols-1 sm:grid-cols-3 gap-[1.6rem]">
      <div class="rounded-[8px] bg-white p-[1.8rem] shadow-sm">
        <p class="text-[1.2rem] font-[500] uppercase tracking-wide text-slate-500">Monitored channels</p>
        <p class="mt-[0.6rem] text-[2.4rem] font-[700] text-slate-900">{{ channels.length }}</p>
      </div>
      <div class="rounded-[8px] bg-white p-[1.8rem] shadow-sm">
        <p class="text-[1.2rem] font-[500] uppercase tracking-wide text-slate-500">Healthy</p>
        <p class="mt-[0.6rem] text-[2.4rem] font-[700] text-[#166534]">{{ healthyCount }}</p>
      </div>
      <div class="rounded-[8px] bg-white p-[1.8rem] shadow-sm">
        <p class="text-[1.2rem] font-[500] uppercase tracking-wide text-slate-500">Channels with warnings</p>
        <p
          class="mt-[0.6rem] text-[2.4rem] font-[700]"
          :class="warningCount > 0 ? 'text-[#B42318]' : 'text-slate-900'"
        >
          {{ warningCount }}
        </p>
      </div>
    </section>

    <!-- Tier 2: Filter Tabs & Channel Cards -->
    <section class="rounded-[8px] bg-white p-[2rem] shadow-sm">
      <div class="mb-[1.6rem] flex flex-wrap items-center gap-[0.8rem]">
        <button
          v-for="tab in [
            { id: 'ALL', label: `All (${channels.length})` },
            { id: 'MERCHANT', label: 'Merchant' },
            { id: 'CUSTOMER', label: 'Customer' },
            { id: 'WARNINGS', label: `Warnings (${warningCount})` },
          ]"
          :key="tab.id"
          type="button"
          class="rounded-[6px] px-[1.2rem] py-[0.6rem] text-[1.3rem] font-[500] transition-colors"
          :class="activeFilter === tab.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'"
          @click="activeFilter = tab.id"
        >
          {{ tab.label }}
        </button>
      </div>

      <div v-if="store.loading && !channels.length" class="py-[3rem] text-center text-[1.4rem] text-slate-500">
        Loading channel diagnostics…
      </div>

      <div v-else-if="!filteredChannels.length" class="py-[3rem] text-center text-[1.4rem] text-slate-500">
        No channels match this filter.
      </div>

      <div v-else class="flex flex-col gap-[1.2rem]">
        <div
          v-for="item in filteredChannels"
          :key="rowKey(item)"
          class="rounded-[8px] border p-[1.6rem] transition-colors"
          :class="item.warnings?.length ? 'border-[#FECACA] bg-[#FEF2F2]/40' : 'border-slate-200 bg-white'"
        >
          <div class="flex flex-wrap items-center justify-between gap-[1.2rem]">
            <div class="flex flex-wrap items-center gap-[1rem]">
              <span class="rounded-[4px] bg-slate-100 px-[0.8rem] py-[0.2rem] text-[1.1rem] font-[600] uppercase text-slate-700">
                {{ item.scope }}
              </span>
              <span class="text-[1.6rem] font-[700] text-slate-900">{{ item.channel }}</span>
              <span
                :class="item.enabled ? 'bg-[#B5F9B4] text-[#166534]' : 'bg-slate-100 text-slate-600'"
                class="inline-flex items-center rounded-full px-[1rem] py-[0.2rem] text-[1.2rem] font-[500]"
              >
                {{ item.enabled ? "Enabled" : "Disabled" }}
              </span>
              <span
                v-if="item.warnings?.length"
                class="inline-flex items-center rounded-full bg-[#FFBFBF] px-[1rem] py-[0.2rem] text-[1.2rem] font-[600] text-[#B42318]"
              >
                {{ item.warnings.length }} {{ item.warnings.length === 1 ? "warning" : "warnings" }}
              </span>
              <span
                v-if="item.connectedAccountCount !== null && item.connectedAccountCount !== undefined"
                class="text-[1.2rem] text-slate-600"
              >
                {{ item.connectedAccountCount }} connected store {{ item.connectedAccountCount === 1 ? "account" : "accounts" }}
              </span>
            </div>

            <div class="flex items-center gap-[1.2rem]">
              <span class="text-[1.2rem] text-slate-500">
                Last event: {{ formatTimestamp(item.lastEventAt) }}
              </span>
              <button
                type="button"
                class="text-[1.2rem] font-[600] text-slate-700 underline hover:text-slate-900"
                @click="toggleExpanded(item)"
              >
                {{ expandedKey === rowKey(item) ? "Hide details" : "Inspect webhook" }}
              </button>
            </div>
          </div>

          <!-- Warnings list -->
          <ul v-if="item.warnings?.length" class="mt-[1rem] list-disc space-y-[0.4rem] pl-[2rem] text-[1.3rem] text-[#B42318]">
            <li v-for="(warning, idx) in item.warnings" :key="idx">{{ warning }}</li>
          </ul>

          <!-- Tier 3: Expandable redacted webhook details -->
          <div
            v-if="expandedKey === rowKey(item)"
            class="mt-[1.2rem] grid grid-cols-1 md:grid-cols-2 gap-[1.2rem] rounded-[6px] border border-slate-200 bg-slate-50 p-[1.2rem] text-[1.2rem]"
          >
            <div>
              <p class="font-[600] text-slate-600">Configured webhook target (redacted)</p>
              <p class="mt-[0.3rem] break-all font-mono text-slate-900">
                {{ item.configuredWebhookTarget || "Not configured" }}
              </p>
            </div>
            <div>
              <p class="font-[600] text-slate-600">Live webhook target (probe, redacted)</p>
              <p class="mt-[0.3rem] break-all font-mono text-slate-900">
                {{ item.liveWebhookTarget || "Not probed / N/A" }}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
