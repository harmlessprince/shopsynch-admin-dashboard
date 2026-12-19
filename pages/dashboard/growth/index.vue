<script setup>
import DataTable from "~/components/table/DataTable.vue";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";
import { formatDateTime, logger } from "~/utils/helpers.js";
import {
  DEMO_MODES,
  PRICING_FEEDBACK_REASONS,
  UpdateDemoStorePayloadSchema,
} from "~/schemas/growth.schema";

definePageMeta({
  layout: "dashboard",
  middleware: "auth-middleware",
  name: "dashboard-growth",
});

useHead({
  title: "Growth - ShopSynch Admin",
});

const growthStore = useGrowthStore();
const toastStore = useToastStore();
const { get } = useApiService();

const activeTab = ref("pricing-feedback");

// ===== Shared Label & Badge Maps =====
const reasonConfig = {
  PRICING_TOO_HIGH: {
    label: "Pricing too high",
    badge: "bg-red-100 text-red-700",
    bar: "bg-red-500",
  },
  UNSURE_WHICH_PLAN: {
    label: "Unsure which plan",
    badge: "bg-amber-100 text-amber-800",
    bar: "bg-amber-500",
  },
  MISSING_FEATURE: {
    label: "Missing feature",
    badge: "bg-purple-100 text-purple-700",
    bar: "bg-purple-500",
  },
  WANT_LIVE_DEMO: {
    label: "Want live demo",
    badge: "bg-emerald-100 text-emerald-800",
    bar: "bg-emerald-500",
  },
  JUST_COMPARING: {
    label: "Just comparing",
    badge: "bg-slate-100 text-slate-700",
    bar: "bg-slate-500",
  },
};

const demoModeConfig = {
  RETAIL: { label: "Retail", badge: "bg-blue-100 text-blue-800" },
  BOOKING: { label: "Booking", badge: "bg-emerald-100 text-emerald-800" },
  PREORDER: { label: "Preorder", badge: "bg-amber-100 text-amber-800" },
  MADE_TO_ORDER: { label: "Made to Order", badge: "bg-purple-100 text-purple-800" },
  SCHEDULED_WINDOW: { label: "Scheduled Window", badge: "bg-indigo-100 text-indigo-800" },
};

const surfaceLabels = {
  footer: "Storefront Footer",
  order_success: "Order Success Page",
  track_order: "Track Order Page",
  payment_link: "Payment Link",
  booking: "Booking Page",
  receipt_email: "Receipt Email",
  demo_store: "Official Demo Store",
  store_not_found: "Store Not Found",
  store_paused: "Paused Storefront",
};

function isSafeHttpUrl(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url.trim());
}

const reasonFilterOptions = [
  { label: "All reasons", value: "" },
  ...PRICING_FEEDBACK_REASONS.map((code) => ({
    label: reasonConfig[code]?.label || code,
    value: code,
  })),
];

const demoModeOptions = DEMO_MODES.map((mode) => ({
  label: demoModeConfig[mode]?.label || mode,
  value: mode,
}));

function getReasonMeta(code) {
  return reasonConfig[code] || {
    label: code || "Unknown",
    badge: "bg-slate-100 text-slate-700",
    bar: "bg-slate-500",
  };
}

function getDemoModeMeta(mode) {
  return demoModeConfig[mode] || {
    label: mode || "Unassigned",
    badge: "bg-slate-100 text-slate-700",
  };
}

function getSurfaceLabel(surface) {
  return surfaceLabels[surface] || surface || "Unknown";
}

// ===== Tab 1: Pricing Exit-Intent & Leads =====
const feedbackFilters = reactive({
  reasonCode: "",
  hasContactOnly: false,
  startDate: "",
  endDate: "",
});

const leadsHeaders = [
  { title: "Reason", accessor: "reasonCode" },
  { title: "Contact", accessor: "contact" },
  { title: "Feature Note", accessor: "featureNote" },
  { title: "UTM Source / Page", accessor: "utmSource" },
  { title: "Date", accessor: "createdAt" },
];

function toStartIso(dateStr) {
  return dateStr ? `${dateStr}T00:00:00.000Z` : "";
}

function toEndIso(dateStr) {
  return dateStr ? `${dateStr}T23:59:59.999Z` : "";
}

const totalSubmissions = computed(() => growthStore.pricingFeedbackSummary?.totalSubmissions ?? 0);
const totalLeadsWithContact = computed(() => growthStore.pricingFeedbackSummary?.totalLeadsWithContact ?? 0);
const leadCaptureRate = computed(() => {
  if (!totalSubmissions.value) return "0.0";
  return ((totalLeadsWithContact.value / totalSubmissions.value) * 100).toFixed(1);
});

const reasonBreakdown = computed(() => {
  const summary = growthStore.pricingFeedbackSummary;
  const rows = summary?.reasons || summary?.breakdown || [];
  return [...rows].sort((a, b) => (b.count || 0) - (a.count || 0));
});

const hasPrevLeads = computed(() => growthStore.pricingFeedbackPagination.page > 0);
const hasNextLeads = computed(() => {
  const { page, totalPages } = growthStore.pricingFeedbackPagination;
  return totalPages > 0 && page + 1 < totalPages;
});

async function loadPricingFeedback({ page = 0, size = growthStore.pricingFeedbackPagination.size, includeSummary = false } = {}) {
  const startDate = toStartIso(feedbackFilters.startDate);
  const endDate = toEndIso(feedbackFilters.endDate);

  const tasks = [
    growthStore.fetchPricingFeedbackList({
      reasonCode: feedbackFilters.reasonCode,
      hasContact: feedbackFilters.hasContactOnly ? true : null,
      startDate,
      endDate,
      page,
      size,
    }),
  ];

  if (includeSummary) {
    tasks.push(growthStore.fetchPricingFeedbackSummary({ startDate, endDate }));
  }

  try {
    await Promise.all(tasks);
  } catch (err) {
    logger.error("Failed to load pricing feedback", err);
  }
}

function resetFeedbackFilters() {
  feedbackFilters.reasonCode = "";
  feedbackFilters.hasContactOnly = false;
  feedbackFilters.startDate = "";
  feedbackFilters.endDate = "";
  loadPricingFeedback({ page: 0, includeSummary: true });
}

async function copyContact(value) {
  if (!value || !import.meta.client) return;
  try {
    await navigator.clipboard.writeText(value);
    toastStore.success("Contact copied to clipboard", "");
  } catch (err) {
    logger.error("Failed to copy contact", err);
  }
}

// ===== Tab 2: Official Demo Stores =====
const demoStoresHeaders = [
  { title: "Business & Slug", accessor: "businessName" },
  { title: "Demo Mode", accessor: "demoMode" },
  { title: "Storefront Preview", accessor: "storefrontUrl" },
  { title: "Actions", accessor: "_action" },
];

const showDemoStoreModal = ref(false);
const editingDemoStore = ref(null);
const demoStoreForm = reactive({
  tenantId: "",
  demoMode: "RETAIL",
});
const demoStoreFormError = ref("");

const merchantOptions = ref([]);
const merchantSearchLoading = ref(false);
const merchantCustomValue = ref("");

async function searchMerchants(query = "") {
  merchantSearchLoading.value = true;
  try {
    const params = { page: 0, limit: 25 };
    if (query) params.search = query;
    const response = await get(endpoints.admin.merchants.list, params, { forceMode: "live" });
    const data = response?.data;
    const list = Array.isArray(data)
      ? data
      : data?.items || data?.merchants || data?.tenants || data?.content || [];
    merchantOptions.value = list.map((merchant) => {
      const id = merchant.tenantId || merchant.id;
      const name = merchant.businessTradingName || merchant.businessName || merchant.name || merchant.slug || id;
      const slug = merchant.slug ? ` (${merchant.slug})` : "";
      return {
        label: `${name}${slug}`,
        value: id,
      };
    });
  } catch (err) {
    logger.error("Failed to search merchants for demo store modal", err);
  } finally {
    merchantSearchLoading.value = false;
  }
}

function openAddDemoStoreModal() {
  editingDemoStore.value = null;
  demoStoreForm.tenantId = "";
  demoStoreForm.demoMode = "RETAIL";
  merchantCustomValue.value = "";
  demoStoreFormError.value = "";
  showDemoStoreModal.value = true;
  if (!merchantOptions.value.length) {
    searchMerchants("");
  }
}

function openEditDemoStoreModal(storeRow) {
  editingDemoStore.value = storeRow;
  demoStoreForm.tenantId = storeRow.tenantId;
  demoStoreForm.demoMode = storeRow.demoMode || "RETAIL";
  demoStoreFormError.value = "";
  showDemoStoreModal.value = true;
}

function handleCreateCustomTenantId(rawTenantId) {
  const cleaned = String(rawTenantId || "").trim();
  if (!cleaned) return;
  demoStoreForm.tenantId = cleaned;
  merchantCustomValue.value = cleaned;
}

async function submitDemoStoreModal() {
  demoStoreFormError.value = "";
  const targetTenantId = String(demoStoreForm.tenantId || merchantCustomValue.value || "").trim();
  if (!targetTenantId) {
    demoStoreFormError.value = "Select a merchant or enter a Tenant ID.";
    return;
  }

  const parsed = UpdateDemoStorePayloadSchema.safeParse({
    isDemoStore: true,
    demoMode: demoStoreForm.demoMode || null,
  });

  if (!parsed.success) {
    demoStoreFormError.value = parsed.error.issues[0]?.message || "Invalid demo store settings.";
    return;
  }

  try {
    await growthStore.updateTenantDemoStore(targetTenantId, parsed.data);
    toastStore.success(
      editingDemoStore.value ? "Demo store mode updated" : "Merchant flagged as official demo store",
      "",
    );
    showDemoStoreModal.value = false;
    await growthStore.fetchDemoStores();
  } catch (err) {
    logger.error("Failed to update demo store", err);
  }
}

async function removeDemoStoreFlag(storeRow) {
  try {
    await growthStore.updateTenantDemoStore(storeRow.tenantId, {
      isDemoStore: false,
      demoMode: null,
    });
    toastStore.success(`Removed demo store flag from ${storeRow.businessName || storeRow.slug}`, "");
  } catch (err) {
    logger.error("Failed to remove demo store flag", err);
  }
}

// ===== Tab 3: Storefront Attribution =====
const topMerchantsHeaders = [
  { title: "Rank", accessor: "rank" },
  { title: "Merchant Slug", accessor: "merchantSlug" },
  { title: "Referred Signups", accessor: "referredCount" },
  { title: "Storefront", accessor: "_action" },
];

const totalStorefrontSignups = computed(
  () => growthStore.storefrontAttributionSummary?.totalStorefrontReferredSignups ?? 0,
);

const attributionSurfaces = computed(() => {
  const rows = growthStore.storefrontAttributionSummary?.breakdownBySurface || [];
  return [...rows].sort((a, b) => (b.count || 0) - (a.count || 0));
});

const topReferringMerchants = computed(() => {
  const rows = growthStore.storefrontAttributionSummary?.topReferringMerchants || [];
  return rows.map((row, idx) => ({
    rank: idx + 1,
    merchantSlug: row.merchantSlug,
    referredCount: row.referredCount ?? row.count ?? 0,
  }));
});

function surfacePercentage(count) {
  if (!totalStorefrontSignups.value) return "0.0";
  return ((count / totalStorefrontSignups.value) * 100).toFixed(1);
}

// ===== Initial & Tab Data Loading =====
async function refreshActiveTab() {
  if (activeTab.value === "pricing-feedback") {
    await loadPricingFeedback({
      page: growthStore.pricingFeedbackPagination.page,
      includeSummary: true,
    });
  } else if (activeTab.value === "demo-stores") {
    await growthStore.fetchDemoStores();
  } else if (activeTab.value === "attribution") {
    await growthStore.fetchStorefrontAttributionSummary();
  }
}

watch(activeTab, async (tab) => {
  try {
    if (tab === "demo-stores" && !growthStore.demoStores.length) {
      await growthStore.fetchDemoStores();
    } else if (tab === "attribution" && !growthStore.storefrontAttributionSummary) {
      await growthStore.fetchStorefrontAttributionSummary();
    }
  } catch (err) {
    logger.error("Failed to load growth tab data", err);
  }
});

onMounted(async () => {
  try {
    await Promise.all([
      loadPricingFeedback({ page: 0, includeSummary: true }),
      growthStore.fetchDemoStores(),
      growthStore.fetchStorefrontAttributionSummary(),
    ]);
  } catch (err) {
    logger.error("Failed to initialize growth dashboard", err);
  }
});
</script>

<template>
  <div class="space-y-[2rem] pb-[4rem] text-[1.4rem]">
    <!-- Header & Tabs -->
    <section class="rounded-[8px] bg-white p-[2rem] shadow-sm">
      <div class="flex flex-col gap-[1.6rem] lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 class="text-[2.2rem] font-[700] text-[#121212]">Growth &amp; Acquisition</h1>
          <p class="mt-[0.4rem] text-[1.4rem] text-[#616161]">
            Monitor pricing exit-intent objections, manage official showcase demo stores, and track storefront-referred signups.
          </p>
        </div>
        <BaseButton
          size="sm"
          radius="8px"
          variant="outline"
          :loading="
            growthStore.summaryLoading ||
              growthStore.feedbackLoading ||
              growthStore.demoStoresLoading ||
              growthStore.attributionLoading
          "
          @click="refreshActiveTab"
        >
          Reload
        </BaseButton>
      </div>

      <div class="mt-[1.6rem] flex flex-wrap gap-[0.8rem] border-t border-[#EDEFF2] pt-[1.6rem]">
        <BaseButton
          size="sm"
          radius="8px"
          :variant="activeTab === 'pricing-feedback' ? 'primary' : 'outline'"
          @click="activeTab = 'pricing-feedback'"
        >
          Pricing Exit-Intent &amp; Leads ({{ totalSubmissions }})
        </BaseButton>
        <BaseButton
          size="sm"
          radius="8px"
          :variant="activeTab === 'demo-stores' ? 'primary' : 'outline'"
          @click="activeTab = 'demo-stores'"
        >
          Demo Stores ({{ growthStore.demoStores.length }})
        </BaseButton>
        <BaseButton
          size="sm"
          radius="8px"
          :variant="activeTab === 'attribution' ? 'primary' : 'outline'"
          @click="activeTab = 'attribution'"
        >
          Storefront Attribution ({{ totalStorefrontSignups }})
        </BaseButton>
      </div>
    </section>

    <!-- ===== TAB 1: PRICING EXIT-INTENT & LEADS ===== -->
    <template v-if="activeTab === 'pricing-feedback'">
      <!-- KPI Summary Cards -->
      <section class="grid grid-cols-1 gap-[1.6rem] md:grid-cols-3">
        <div class="rounded-[8px] bg-white p-[2rem] shadow-sm border border-slate-100">
          <div class="flex items-center justify-between">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-[#616161]">Total Responses</p>
            <span class="material-symbols-outlined text-primary">forum</span>
          </div>
          <p class="mt-[0.8rem] text-[2.8rem] font-[700] text-[#121212]">
            {{ totalSubmissions.toLocaleString() }}
          </p>
          <p class="mt-[0.4rem] text-[1.2rem] text-[#616161]">
            Exit-intent submissions captured on the pricing page
          </p>
        </div>

        <div class="rounded-[8px] bg-white p-[2rem] shadow-sm border border-slate-100">
          <div class="flex items-center justify-between">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-[#616161]">Leads with Contact</p>
            <span class="material-symbols-outlined text-emerald-600">contact_mail</span>
          </div>
          <p class="mt-[0.8rem] text-[2.8rem] font-[700] text-emerald-700">
            {{ totalLeadsWithContact.toLocaleString() }}
          </p>
          <p class="mt-[0.4rem] text-[1.2rem] text-[#616161]">
            Respondents who shared an email or WhatsApp contact
          </p>
        </div>

        <div class="rounded-[8px] bg-white p-[2rem] shadow-sm border border-slate-100">
          <div class="flex items-center justify-between">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-[#616161]">Lead Capture Rate</p>
            <span class="material-symbols-outlined text-indigo-600">percent</span>
          </div>
          <p class="mt-[0.8rem] text-[2.8rem] font-[700] text-primary">
            {{ leadCaptureRate }}%
          </p>
          <p class="mt-[0.4rem] text-[1.2rem] text-[#616161]">
            Share of pricing objections converting to follow-up leads
          </p>
        </div>
      </section>

      <!-- Horizontal Reason Breakdown Bars -->
      <section class="rounded-[8px] bg-white p-[2rem] shadow-sm">
        <div class="flex items-center justify-between mb-[1.6rem]">
          <div>
            <h2 class="text-[1.6rem] font-[700] text-[#121212]">Objection Reason Breakdown</h2>
            <p class="text-[1.3rem] text-[#616161]">Distribution of why visitors paused on the pricing page.</p>
          </div>
        </div>

        <div v-if="growthStore.summaryLoading" class="space-y-[1.2rem]">
          <div v-for="i in 4" :key="i" class="h-[3.2rem] animate-pulse rounded-[6px] bg-slate-100" />
        </div>

        <div v-else-if="reasonBreakdown.length === 0" class="rounded-[8px] border border-dashed border-slate-200 p-[2.4rem] text-center text-[#616161]">
          No pricing feedback submissions recorded for the selected date range.
        </div>

        <div v-else class="space-y-[1.4rem]">
          <div v-for="item in reasonBreakdown" :key="item.reasonCode" class="space-y-[0.5rem]">
            <div class="flex items-center justify-between text-[1.35rem]">
              <div class="flex items-center gap-[0.8rem]">
                <span
                  :class="getReasonMeta(item.reasonCode).badge"
                  class="inline-flex items-center rounded-full px-[1rem] py-[0.2rem] text-[1.2rem] font-[600]"
                >
                  {{ getReasonMeta(item.reasonCode).label }}
                </span>
              </div>
              <div class="flex items-center gap-[1rem] font-[600] text-[#121212]">
                <span>{{ (item.count || 0).toLocaleString() }}</span>
                <span class="w-[5.2rem] text-right text-[#616161]">
                  {{ Number(item.percentage || 0).toFixed(1) }}%
                </span>
              </div>
            </div>
            <div class="h-[0.9rem] w-full overflow-hidden rounded-full bg-slate-100">
              <div
                :class="getReasonMeta(item.reasonCode).bar"
                class="h-full rounded-full transition-all duration-300"
                :style="{ width: `${Math.min(100, Math.max(0, Number(item.percentage || 0)))}%` }"
              />
            </div>
          </div>
        </div>
      </section>

      <!-- Filters for Leads Table -->
      <section class="rounded-[8px] bg-white p-[1.6rem] shadow-sm">
        <div class="grid grid-cols-1 gap-[1.2rem] md:grid-cols-2 lg:grid-cols-5 lg:items-end">
          <div>
            <BaseSelectInput
              v-model="feedbackFilters.reasonCode"
              :options="reasonFilterOptions"
              label="Reason"
              @update:model-value="loadPricingFeedback({ page: 0 })"
            />
          </div>

          <div>
            <label class="mb-[0.6rem] block text-[1.3rem] font-[600] text-[#333]">Start Date</label>
            <input
              v-model="feedbackFilters.startDate"
              type="date"
              class="w-full rounded-[8px] border border-[#D9D9D9] bg-white px-[1.2rem] py-[0.9rem] text-[1.4rem] text-[#121212] focus:border-primary focus:outline-none"
              @change="loadPricingFeedback({ page: 0, includeSummary: true })"
            >
          </div>

          <div>
            <label class="mb-[0.6rem] block text-[1.3rem] font-[600] text-[#333]">End Date</label>
            <input
              v-model="feedbackFilters.endDate"
              type="date"
              class="w-full rounded-[8px] border border-[#D9D9D9] bg-white px-[1.2rem] py-[0.9rem] text-[1.4rem] text-[#121212] focus:border-primary focus:outline-none"
              @change="loadPricingFeedback({ page: 0, includeSummary: true })"
            >
          </div>

          <div class="flex items-center pb-[0.8rem]">
            <label class="inline-flex cursor-pointer items-center gap-[0.8rem] select-none">
              <input
                v-model="feedbackFilters.hasContactOnly"
                type="checkbox"
                class="h-[1.8rem] w-[1.8rem] rounded border-slate-300 text-primary focus:ring-primary"
                @change="loadPricingFeedback({ page: 0 })"
              >
              <span class="text-[1.35rem] font-[600] text-[#121212]">With contact only</span>
            </label>
          </div>

          <div class="flex justify-end pb-[0.2rem]">
            <BaseButton
              size="sm"
              radius="8px"
              variant="outline"
              @click="resetFeedbackFilters"
            >
              Reset Filters
            </BaseButton>
          </div>
        </div>
      </section>

      <!-- Leads Table -->
      <section class="overflow-hidden rounded-[8px] bg-white shadow-sm">
        <DataTable
          title="Pricing Feedback & Leads"
          :subtitle="`${growthStore.pricingFeedbackPagination.total.toLocaleString()} matching submissions`"
          :table-header="leadsHeaders"
          :table-data="growthStore.pricingFeedbackItems"
          :loading="growthStore.feedbackLoading"
          pagination-type="cursor"
          :has-prev="hasPrevLeads"
          :has-next="hasNextLeads"
          :current-page="growthStore.pricingFeedbackPagination.page + 1"
          :current-limit="growthStore.pricingFeedbackPagination.size"
          empty-state-title="No pricing feedback found"
          empty-state-description="Adjust your filters or wait for new exit-intent submissions from the pricing page."
          @prev="loadPricingFeedback({ page: growthStore.pricingFeedbackPagination.page - 1 })"
          @next="loadPricingFeedback({ page: growthStore.pricingFeedbackPagination.page + 1 })"
          @change-limit="loadPricingFeedback({ page: 0, size: $event })"
        >
          <template #cell(reasonCode)="{ row }">
            <span
              :class="getReasonMeta(row.reasonCode).badge"
              class="inline-flex items-center rounded-full px-[1rem] py-[0.3rem] text-[1.2rem] font-[600]"
            >
              {{ getReasonMeta(row.reasonCode).label }}
            </span>
          </template>

          <template #cell(contact)="{ row }">
            <div v-if="row.contact" class="flex items-center gap-[0.6rem]">
              <span class="font-[600] text-[#121212]">{{ row.contact }}</span>
              <button
                type="button"
                class="inline-flex items-center text-[#616161] hover:text-primary cursor-pointer"
                title="Copy contact"
                @click="copyContact(row.contact)"
              >
                <span class="material-symbols-outlined text-[1.6rem]">content_copy</span>
              </button>
            </div>
            <span v-else class="text-slate-400 italic">Anonymous</span>
          </template>

          <template #cell(featureNote)="{ row }">
            <p
              v-if="row.featureNote"
              class="max-w-[30rem] whitespace-normal break-words text-[1.3rem] text-[#121212]"
            >
              {{ row.featureNote }}
            </p>
            <span v-else class="text-slate-400">&mdash;</span>
          </template>

          <template #cell(utmSource)="{ row }">
            <div class="space-y-[0.2rem] max-w-[26rem]">
              <p v-if="row.utmSource || row.utmMedium || row.utmCampaign" class="text-[1.25rem] font-[600] text-[#121212] truncate">
                {{ [row.utmSource, row.utmMedium, row.utmCampaign].filter(Boolean).join(" / ") }}
              </p>
              <a
                v-if="isSafeHttpUrl(row.pageUrl)"
                :href="row.pageUrl.trim()"
                target="_blank"
                rel="noopener noreferrer"
                class="block truncate text-[1.2rem] text-primary hover:underline"
                :title="row.pageUrl"
              >
                {{ row.pageUrl }}
              </a>
              <span
                v-else-if="row.pageUrl"
                class="block truncate text-[1.2rem] text-slate-600"
                :title="row.pageUrl"
              >
                {{ row.pageUrl }}
              </span>
              <span
                v-if="!row.utmSource && !row.utmMedium && !row.utmCampaign && !row.pageUrl"
                class="text-slate-400"
              >
                &mdash;
              </span>
            </div>
          </template>

          <template #cell(createdAt)="{ row }">
            <span class="text-[1.3rem] text-[#616161]">
              {{ row.createdAt ? formatDateTime(row.createdAt) : "—" }}
            </span>
          </template>
        </DataTable>
      </section>
    </template>

    <!-- ===== TAB 2: OFFICIAL DEMO STORES ===== -->
    <template v-else-if="activeTab === 'demo-stores'">
      <section class="overflow-hidden rounded-[8px] bg-white shadow-sm">
        <DataTable
          title="Official Demo Stores"
          subtitle="Showcase storefronts featured across ShopSynch onboarding and marketing surfaces."
          :table-header="demoStoresHeaders"
          :table-data="growthStore.demoStores"
          :loading="growthStore.demoStoresLoading"
          :has-pagination="false"
          empty-state-title="No official demo stores configured"
          empty-state-description="Flag a tenant as an official demo store to power interactive storefront showcases."
        >
          <template #toolbar-actions>
            <BaseButton
              size="sm"
              radius="8px"
              variant="primary"
              @click="openAddDemoStoreModal"
            >
              + Flag Demo Store
            </BaseButton>
          </template>

          <template #cell(businessName)="{ row }">
            <div>
              <NuxtLink
                :to="`/dashboard/merchants/${row.tenantId}`"
                class="font-[700] text-primary hover:underline"
              >
                {{ row.businessName || row.slug || row.tenantId }}
              </NuxtLink>
              <p class="text-[1.2rem] text-[#616161] font-mono">
                {{ row.slug || "—" }} · {{ row.tenantId }}
              </p>
            </div>
          </template>

          <template #cell(demoMode)="{ row }">
            <span
              :class="getDemoModeMeta(row.demoMode).badge"
              class="inline-flex items-center rounded-full px-[1rem] py-[0.3rem] text-[1.2rem] font-[600]"
            >
              {{ getDemoModeMeta(row.demoMode).label }}
            </span>
          </template>

          <template #cell(storefrontUrl)="{ row }">
            <a
              v-if="row.storefrontUrl"
              :href="row.storefrontUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-[0.4rem] text-[1.3rem] font-[600] text-primary hover:underline"
            >
              <span>{{ row.storefrontUrl }}</span>
              <span class="material-symbols-outlined text-[1.6rem]">open_in_new</span>
            </a>
            <span v-else class="text-slate-400">&mdash;</span>
          </template>

          <template #cell(_action)="{ row }">
            <div class="flex items-center gap-[0.8rem]">
              <button
                type="button"
                class="rounded-[6px] border border-slate-200 px-[1rem] py-[0.4rem] text-[1.25rem] font-[600] text-[#121212] hover:bg-slate-50 cursor-pointer"
                :disabled="growthStore.updatingDemoStore"
                @click="openEditDemoStoreModal(row)"
              >
                Change Mode
              </button>
              <button
                type="button"
                class="rounded-[6px] border border-red-200 bg-red-50 px-[1rem] py-[0.4rem] text-[1.25rem] font-[600] text-red-700 hover:bg-red-100 cursor-pointer"
                :disabled="growthStore.updatingDemoStore"
                @click="removeDemoStoreFlag(row)"
              >
                Remove
              </button>
            </div>
          </template>
        </DataTable>
      </section>
    </template>

    <!-- ===== TAB 3: STOREFRONT ATTRIBUTION ===== -->
    <template v-else-if="activeTab === 'attribution'">
      <section class="grid grid-cols-1 gap-[1.6rem] md:grid-cols-3">
        <div class="rounded-[8px] bg-white p-[2rem] shadow-sm border border-slate-100">
          <div class="flex items-center justify-between">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-[#616161]">
              Storefront-Referred Signups
            </p>
            <span class="material-symbols-outlined text-primary">storefront</span>
          </div>
          <p class="mt-[0.8rem] text-[2.8rem] font-[700] text-[#121212]">
            {{ totalStorefrontSignups.toLocaleString() }}
          </p>
          <p class="mt-[0.4rem] text-[1.2rem] text-[#616161]">
            Merchants acquired via "Powered by ShopSynch" links
          </p>
        </div>

        <div class="rounded-[8px] bg-white p-[2rem] shadow-sm border border-slate-100">
          <div class="flex items-center justify-between">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-[#616161]">
              Active Surfaces
            </p>
            <span class="material-symbols-outlined text-indigo-600">layers</span>
          </div>
          <p class="mt-[0.8rem] text-[2.8rem] font-[700] text-indigo-700">
            {{ attributionSurfaces.length }}
          </p>
          <p class="mt-[0.4rem] text-[1.2rem] text-[#616161]">
            Distinct storefront placements driving merchant signups
          </p>
        </div>

        <div class="rounded-[8px] bg-white p-[2rem] shadow-sm border border-slate-100">
          <div class="flex items-center justify-between">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-[#616161]">
              Top Referring Merchants
            </p>
            <span class="material-symbols-outlined text-emerald-600">emoji_events</span>
          </div>
          <p class="mt-[0.8rem] text-[2.8rem] font-[700] text-emerald-700">
            {{ topReferringMerchants.length }}
          </p>
          <p class="mt-[0.4rem] text-[1.2rem] text-[#616161]">
            Storefronts generating organic merchant referrals
          </p>
        </div>
      </section>

      <!-- Breakdown by Surface -->
      <section class="rounded-[8px] bg-white p-[2rem] shadow-sm">
        <div class="mb-[1.6rem]">
          <h2 class="text-[1.6rem] font-[700] text-[#121212]">Signups by Storefront Surface</h2>
          <p class="text-[1.3rem] text-[#616161]">
            Grouped by <code class="rounded bg-slate-100 px-[0.4rem] py-[0.1rem] text-[1.2rem]">utm_content</code> placement across storefront touchpoints.
          </p>
        </div>

        <div v-if="growthStore.attributionLoading" class="space-y-[1.2rem]">
          <div v-for="i in 4" :key="i" class="h-[3.2rem] animate-pulse rounded-[6px] bg-slate-100" />
        </div>

        <div v-else-if="attributionSurfaces.length === 0" class="rounded-[8px] border border-dashed border-slate-200 p-[2.4rem] text-center text-[#616161]">
          No storefront-attributed signups recorded yet.
        </div>

        <div v-else class="space-y-[1.4rem]">
          <div v-for="item in attributionSurfaces" :key="item.surface" class="space-y-[0.5rem]">
            <div class="flex items-center justify-between text-[1.35rem]">
              <div class="flex items-center gap-[0.8rem]">
                <span class="font-[600] text-[#121212]">{{ getSurfaceLabel(item.surface) }}</span>
                <span class="rounded bg-slate-100 px-[0.6rem] py-[0.15rem] font-mono text-[1.15rem] text-slate-600">
                  {{ item.surface }}
                </span>
              </div>
              <div class="flex items-center gap-[1rem] font-[600] text-[#121212]">
                <span>{{ (item.count || 0).toLocaleString() }}</span>
                <span class="w-[5.2rem] text-right text-[#616161]">
                  {{ surfacePercentage(item.count || 0) }}%
                </span>
              </div>
            </div>
            <div class="h-[0.9rem] w-full overflow-hidden rounded-full bg-slate-100">
              <div
                class="h-full rounded-full bg-primary transition-all duration-300"
                :style="{ width: `${Math.min(100, Number(surfacePercentage(item.count || 0)))}%` }"
              />
            </div>
          </div>
        </div>
      </section>

      <!-- Top Referring Merchants Table -->
      <section class="overflow-hidden rounded-[8px] bg-white shadow-sm">
        <DataTable
          title="Top Referring Merchants"
          subtitle="Merchants whose storefronts have driven the most ShopSynch signups."
          :table-header="topMerchantsHeaders"
          :table-data="topReferringMerchants"
          :loading="growthStore.attributionLoading"
          :has-pagination="false"
          empty-state-title="No referring merchants yet"
          empty-state-description="Merchants whose storefronts refer new signups will be ranked here."
        >
          <template #cell(rank)="{ row }">
            <span class="inline-flex h-[2.6rem] w-[2.6rem] items-center justify-center rounded-full bg-slate-100 text-[1.25rem] font-[700] text-slate-700">
              {{ row.rank }}
            </span>
          </template>

          <template #cell(merchantSlug)="{ row }">
            <span class="font-mono font-[700] text-[#121212]">{{ row.merchantSlug }}</span>
          </template>

          <template #cell(referredCount)="{ row }">
            <span class="inline-flex items-center rounded-full bg-emerald-50 px-[1rem] py-[0.25rem] font-[700] text-emerald-700">
              {{ row.referredCount.toLocaleString() }} signups
            </span>
          </template>

          <template #cell(_action)="{ row }">
            <a
              :href="`https://${row.merchantSlug}.shopsynch.com`"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-[0.4rem] text-[1.3rem] font-[600] text-primary hover:underline"
            >
              <span>Visit Storefront</span>
              <span class="material-symbols-outlined text-[1.6rem]">open_in_new</span>
            </a>
          </template>
        </DataTable>
      </section>
    </template>

    <!-- ===== MODAL: FLAG / EDIT OFFICIAL DEMO STORE ===== -->
    <div
      v-if="showDemoStoreModal"
      class="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-[1.6rem]"
      @click.self="showDemoStoreModal = false"
    >
      <div class="w-full max-w-[52rem] rounded-[12px] bg-white p-[2.4rem] shadow-xl">
        <div class="flex items-center justify-between border-b border-slate-100 pb-[1.4rem]">
          <div>
            <h2 class="text-[1.8rem] font-[700] text-[#121212]">
              {{ editingDemoStore ? "Update Demo Store Mode" : "Flag Official Demo Store" }}
            </h2>
            <p class="mt-[0.2rem] text-[1.3rem] text-[#616161]">
              {{
                editingDemoStore
                  ? `Change the showcase commerce mode for ${editingDemoStore.businessName || editingDemoStore.slug}.`
                  : "Search for a merchant or paste a Tenant ID to register it as an official demo store."
              }}
            </p>
          </div>
          <button
            type="button"
            class="rounded-full p-[0.4rem] text-slate-500 hover:bg-slate-100 cursor-pointer"
            @click="showDemoStoreModal = false"
          >
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <div class="mt-[2rem] space-y-[1.6rem]">
          <div v-if="!editingDemoStore">
            <SearchableSelectInput
              v-model="demoStoreForm.tenantId"
              v-model:custom-value="merchantCustomValue"
              :options="merchantOptions"
              label="Merchant / Tenant ID"
              placeholder="Search merchants by name or slug..."
              search-placeholder="Type merchant name, slug, or paste Tenant ID..."
              :remote-search="true"
              :loading="merchantSearchLoading"
              :allow-create="true"
              create-label="Use Tenant ID"
              @search="searchMerchants"
              @create="handleCreateCustomTenantId"
            />
          </div>

          <div v-else class="rounded-[8px] border border-slate-200 bg-slate-50 p-[1.2rem]">
            <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Selected Tenant</p>
            <p class="mt-[0.2rem] font-[700] text-[#121212]">
              {{ editingDemoStore.businessName || editingDemoStore.slug }}
            </p>
            <p class="font-mono text-[1.2rem] text-[#616161]">{{ editingDemoStore.tenantId }}</p>
          </div>

          <div>
            <BaseSelectInput
              v-model="demoStoreForm.demoMode"
              :options="demoModeOptions"
              label="Demo Commerce Mode"
            />
          </div>

          <p
            v-if="demoStoreFormError"
            class="rounded-[8px] border border-red-200 bg-red-50 px-[1.2rem] py-[0.8rem] text-[1.3rem] font-[600] text-red-700"
          >
            {{ demoStoreFormError }}
          </p>
        </div>

        <div class="mt-[2.4rem] flex items-center justify-end gap-[1rem] border-t border-slate-100 pt-[1.6rem]">
          <BaseButton
            size="sm"
            radius="8px"
            variant="outline"
            :disabled="growthStore.updatingDemoStore"
            @click="showDemoStoreModal = false"
          >
            Cancel
          </BaseButton>
          <BaseButton
            size="sm"
            radius="8px"
            variant="primary"
            :loading="growthStore.updatingDemoStore"
            @click="submitDemoStoreModal"
          >
            {{ editingDemoStore ? "Save Mode" : "Flag as Demo Store" }}
          </BaseButton>
        </div>
      </div>
    </div>
  </div>
</template>
