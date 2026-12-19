<script setup>
import { logger, formatDate, formatDateTime, formatToMoney } from "~/utils/helpers.js";
import { useVfm, useModal } from "vue-final-modal";
import SendReminderModal from "~/components/Modals/SendReminderModal.vue";
import ResetMerchantPasswordModal from "~/components/Modals/ResetMerchantPasswordModal.vue";
import CompleteComplianceModal from "~/components/Modals/CompleteComplianceModal.vue";
import AddBankAccountModal from "~/components/Modals/AddBankAccountModal.vue";
import UpdateBusinessProfileModal from "~/components/Modals/UpdateBusinessProfileModal.vue";
import UpdateBusinessContactModal from "~/components/Modals/UpdateBusinessContactModal.vue";
import UpdateOwnerKycModal from "~/components/Modals/UpdateOwnerKycModal.vue";
import UpdateStoreSettingsModal from "~/components/Modals/UpdateStoreSettingsModal.vue";
import ConfirmModal from "~/components/Modals/ConfirmModal.vue";
import MerchantPerformanceTab from "~/components/Dashboard/Commerce/MerchantPerformanceTab.vue";
import MerchantSubscriptionTab from "~/components/Dashboard/Commerce/MerchantSubscriptionTab.vue";
import {
  DEMO_MODES,
  UpdateDemoStorePayloadSchema,
  UpdatePoweredByBadgePayloadSchema,
} from "~/schemas/growth.schema";

definePageMeta({
  layout: "dashboard",
  middleware: "auth-middleware",
  name: "dashboard-merchant-detail",
});

const route = useRoute();
const router = useRouter();
const store = useAdminMerchantsStore();
const toastStore = useToastStore();
const vfm = useVfm();

const tenantId = computed(() => String(route.params.tenantId || ""));
const activeTab = computed(() =>
  ["performance", "subscription"].includes(route.query.tab) ? route.query.tab : "profile",
);

function setActiveTab(tab) {
  const nextQuery = { ...route.query };
  if (tab === "profile") {
    delete nextQuery.tab;
  } else {
    nextQuery.tab = tab;
  }
  router.replace({ query: nextQuery });
}

const statusToggleLoading = ref(false);
const classificationUpdating = ref(false);
const inventoryEnabling = ref(false);
const generatingSubaccount = ref(false);

const m = computed(() => store.merchant);

const storefrontModeConfig = {
  HOSTED: { label: "Hosted", class: "bg-blue-100 text-blue-800" },
  EXTERNAL: { label: "External storefront", class: "bg-purple-100 text-purple-800" },
};

const normalizedStorefrontMode = computed(() =>
  m.value?.storefrontMode === "EXTERNAL" ? "EXTERNAL" : "HOSTED",
);

function storefrontModeBadge(mode) {
  return storefrontModeConfig[mode] || storefrontModeConfig.HOSTED;
}

const customDomainStatusConfig = {
  VERIFIED: { label: "Verified", class: "bg-emerald-100 text-emerald-800" },
  UNVERIFIED: { label: "Unverified", class: "bg-amber-100 text-amber-800" },
  FAILED: { label: "Failed", class: "bg-red-100 text-red-700" },
  REMOVED: { label: "Removed", class: "bg-slate-200 text-slate-700" },
};

function customDomainStatusBadge(status) {
  return customDomainStatusConfig[status] || { label: status, class: "bg-slate-100 text-slate-700" };
}

async function copyText(value, label) {
  if (!value || !import.meta.client) return;
  try {
    await navigator.clipboard.writeText(value);
    toastStore.success(`${label} copied`, "");
  } catch (err) {
    logger.error("Clipboard copy failed", err);
  }
}

const classificationBadgeConfig = {
  REAL: { label: "Real Merchant", class: "bg-emerald-100 text-emerald-800" },
  INTERNAL: { label: "Internal Store", class: "bg-purple-100 text-purple-800" },
  TEST: { label: "Test / Smoke Store", class: "bg-slate-200 text-slate-700" },
};

function classificationBadge(value) {
  return classificationBadgeConfig[value] || classificationBadgeConfig.REAL;
}

async function changeClassification(nextClassification) {
  if (!m.value || m.value.classification === nextClassification) return;
  classificationUpdating.value = true;
  try {
    await store.updateMerchantClassification(route.params.tenantId, {
      classification: nextClassification,
      reason: `Manual classification override from merchant detail page (${nextClassification})`,
    });
    await store.fetchMerchantDetail(route.params.tenantId);
  } catch (err) {
    logger.error("Failed to update merchant classification", err);
  } finally {
    classificationUpdating.value = false;
  }
}

const complianceStatusConfig = {
  NOT_SUBMITTED: { label: "Not Submitted", class: "bg-slate-100 text-slate-600" },
  AWAITING_APPROVAL: { label: "Awaiting Approval", class: "bg-yellow-100 text-yellow-700" },
  UNDER_REVIEW: { label: "Under Review", class: "bg-blue-100 text-blue-700" },
  APPROVED: { label: "Approved", class: "bg-green-100 text-green-700" },
  REJECTED: { label: "Rejected", class: "bg-red-100 text-red-700" },
  SUSPENDED: { label: "Suspended", class: "bg-orange-100 text-orange-700" },
};

function complianceBadge(status) {
  return complianceStatusConfig[status] || complianceStatusConfig.NOT_SUBMITTED;
}

function getProfileStatus(merchant) {
  if (!merchant) return { label: 'Not Provided', class: 'bg-slate-100 text-slate-600' }
  const isFilled = merchant.kybDetailFilled || Boolean(merchant.businessTradingName)
  if (merchant.kybCompleted || (merchant.complianceReviewStatus === 'APPROVED' && isFilled)) {
    return { label: 'Approved', class: 'bg-green-100 text-green-700' }
  }
  if (merchant.complianceReviewStatus === 'UNDER_REVIEW' && isFilled) {
    return { label: 'Under Review', class: 'bg-blue-100 text-blue-700' }
  }
  if (merchant.complianceReviewStatus === 'AWAITING_APPROVAL' && isFilled) {
    return { label: 'Awaiting Approval', class: 'bg-yellow-100 text-yellow-700' }
  }
  if (merchant.complianceReviewStatus === 'REJECTED') {
    return { label: 'Rejected', class: 'bg-red-100 text-red-700' }
  }
  if (isFilled) {
    return { label: 'Prefilled', class: 'bg-slate-100 text-slate-700' }
  }
  return { label: 'Not Provided', class: 'bg-slate-100 text-slate-500' }
}

function getContactStatus(merchant) {
  if (!merchant) return { label: 'Not Provided', class: 'bg-slate-100 text-slate-600' }
  const isFilled = merchant.contactDetailFilled || Boolean(merchant.businessPrimaryPhoneNumber)
  if (merchant.complianceReviewStatus === 'APPROVED' && isFilled) {
    return { label: 'Approved', class: 'bg-green-100 text-green-700' }
  }
  if (merchant.complianceReviewStatus === 'UNDER_REVIEW' && isFilled) {
    return { label: 'Under Review', class: 'bg-blue-100 text-blue-700' }
  }
  if (merchant.complianceReviewStatus === 'AWAITING_APPROVAL' && isFilled) {
    return { label: 'Awaiting Approval', class: 'bg-yellow-100 text-yellow-700' }
  }
  if (merchant.complianceReviewStatus === 'REJECTED') {
    return { label: 'Rejected', class: 'bg-red-100 text-red-700' }
  }
  if (isFilled) {
    return { label: 'Prefilled', class: 'bg-slate-100 text-slate-700' }
  }
  return { label: 'Not Provided', class: 'bg-slate-100 text-slate-500' }
}

function getKycStatus(merchant) {
  if (!merchant) return { label: 'Not Provided', class: 'bg-slate-100 text-slate-600' }
  const isFilled = merchant.kycDetailFilled || Boolean(merchant.owner?.idType || merchant.owner?.idNumber || merchant.owner?.address)
  if (merchant.kycCompleted || (merchant.complianceReviewStatus === 'APPROVED' && isFilled)) {
    return { label: 'Approved', class: 'bg-green-100 text-green-700' }
  }
  if (merchant.complianceReviewStatus === 'UNDER_REVIEW' && isFilled) {
    return { label: 'Under Review', class: 'bg-blue-100 text-blue-700' }
  }
  if (merchant.complianceReviewStatus === 'AWAITING_APPROVAL' && isFilled) {
    return { label: 'Awaiting Approval', class: 'bg-yellow-100 text-yellow-700' }
  }
  if (merchant.complianceReviewStatus === 'REJECTED') {
    return { label: 'Rejected', class: 'bg-red-100 text-red-700' }
  }
  if (isFilled) {
    return { label: 'Prefilled', class: 'bg-slate-100 text-slate-700' }
  }
  return { label: 'Not Provided', class: 'bg-slate-100 text-slate-500' }
}

function confirmEnableInventory() {
  const confirmModal = useModal({
    component: ConfirmModal,
    attrs: {
      modalTitle: "Enable Inventory Tracking",
      prompt:
        "This creates a default branch (if none exists) and an inventory record for every product, using each product's current quantity as opening stock. Existing records are left untouched.",
      confirmLabel: "Enable Inventory",
      variant: "primary",
      onConfirm() {
        confirmModal.close();
        enableInventory();
      },
    },
  });
  confirmModal.open();
}

async function enableInventory() {
  inventoryEnabling.value = true;
  try {
    await store.enableMerchantInventory(route.params.tenantId);
    await store.fetchMerchantDetail(route.params.tenantId);
  } catch (err) {
    logger.error("Failed to enable merchant inventory tracking", err);
  } finally {
    inventoryEnabling.value = false;
  }
}

async function toggleStatus() {
  statusToggleLoading.value = true;
  try {
    await store.updateMerchantStatus(route.params.tenantId, !m.value.status);
    await store.fetchMerchantDetail(route.params.tenantId);
  } catch (err) {
    logger.error("Failed to toggle merchant status", err);
  } finally {
    statusToggleLoading.value = false;
  }
}

async function handleGenerateLiveSubaccount(gateway = "PAYSTACK") {
  generatingSubaccount.value = true;
  try {
    await store.generateLiveSubaccount(route.params.tenantId, { gateway });
    await store.fetchBankAccounts(route.params.tenantId);
  } catch (err) {
    logger.error("Failed to generate live subaccount", err);
  } finally {
    generatingSubaccount.value = false;
  }
}

const billingOpsStore = useAdminBillingOperationsStore();
const growthStore = useGrowthStore();
const retiredPlanEvent = ref(null);

// Storefront Growth Controls (Paid White-Label Add-On & Official Demo Store)
const hidePoweredByBadgeToggle = ref(false);
const isDemoStoreToggle = ref(false);
const demoModeSelection = ref("RETAIL");
const demoStoreValidationError = ref("");

const demoModeLabels = {
  RETAIL: "Retail",
  BOOKING: "Booking",
  PREORDER: "Preorder",
  MADE_TO_ORDER: "Made to Order",
  SCHEDULED_WINDOW: "Scheduled Window",
};

const demoModeSelectOptions = DEMO_MODES.map((mode) => ({
  label: demoModeLabels[mode] || mode,
  value: mode,
}));

watch(
  () => store.storeSettings,
  (settings) => {
    if (!settings) return;
    hidePoweredByBadgeToggle.value = Boolean(settings.hidePoweredByBadge);
    isDemoStoreToggle.value = Boolean(settings.isDemoStore);
    demoModeSelection.value = settings.demoMode || "RETAIL";
  },
  { immediate: true },
);

async function handleTogglePoweredByBadge(nextValue) {
  const parsed = UpdatePoweredByBadgePayloadSchema.safeParse({
    hidePoweredByBadge: Boolean(nextValue),
  });
  if (!parsed.success) return;

  try {
    const updated = await growthStore.updateTenantPoweredByBadge(
      route.params.tenantId,
      parsed.data,
    );
    if (updated) {
      hidePoweredByBadgeToggle.value = Boolean(updated.hidePoweredByBadge);
    }
    await store.fetchStoreSettings(route.params.tenantId);
    toastStore.success(
      parsed.data.hidePoweredByBadge
        ? "Powered by ShopSynch badge hidden (White-Label Add-On enabled)"
        : "Powered by ShopSynch badge restored",
      "",
    );
  } catch (err) {
    hidePoweredByBadgeToggle.value = Boolean(store.storeSettings?.hidePoweredByBadge);
    logger.error("Failed to update Powered by ShopSynch badge override", err);
  }
}

async function handleSaveDemoStore() {
  demoStoreValidationError.value = "";
  const parsed = UpdateDemoStorePayloadSchema.safeParse({
    isDemoStore: isDemoStoreToggle.value,
    demoMode: isDemoStoreToggle.value ? (demoModeSelection.value || null) : null,
  });

  if (!parsed.success) {
    demoStoreValidationError.value =
      parsed.error.issues[0]?.message || "Invalid demo store configuration.";
    return;
  }

  try {
    const updated = await growthStore.updateTenantDemoStore(
      route.params.tenantId,
      parsed.data,
    );
    if (updated) {
      isDemoStoreToggle.value = Boolean(updated.isDemoStore);
      if (updated.demoMode) {
        demoModeSelection.value = updated.demoMode;
      }
    }
    await Promise.all([
      store.fetchStoreSettings(route.params.tenantId),
      store.fetchMerchantDetail(route.params.tenantId),
    ]);
    toastStore.success(
      parsed.data.isDemoStore
        ? `Official demo store enabled (${demoModeLabels[parsed.data.demoMode] || parsed.data.demoMode})`
        : "Official demo store flag removed",
      "",
    );
  } catch (err) {
    logger.error("Failed to update official demo store settings", err);
  }
}

onMounted(async () => {
  try {
    await Promise.all([
      store.fetchMerchantDetail(route.params.tenantId),
      store.fetchBankAccounts(route.params.tenantId),
      store.fetchStoreSettings(route.params.tenantId),
      store.fetchMerchantPaymentGateways(route.params.tenantId),
      store.fetchMerchantBillingAccess(route.params.tenantId),
      checkRetiredPlanEvent(),
    ]);
  } catch (err) {
    logger.error("Failed to load merchant detail, bank accounts, or store settings", err);
  }
});

async function checkRetiredPlanEvent() {
  try {
    const logs = await billingOpsStore.fetchAuditLogs({ tenantId: route.params.tenantId, reason: "plan_retired" });
    if (logs && logs.length > 0) {
      retiredPlanEvent.value = logs[0];
    }
  } catch (err) {
    logger.error("Failed to check retired plan logs", err);
  }
}
</script>

<template>
  <div class="space-y-[1.6rem] text-[1.4rem] text-dashboard_text_color pb-[4rem]">
    <NuxtLink to="/dashboard/merchants" class="inline-flex items-center gap-[0.6rem] font-[700] text-primary">
      <span class="material-symbols-outlined text-[1.8rem]">arrow_back</span>
      Merchants
    </NuxtLink>

    <div v-if="store.error && !m" class="rounded-[8px] border border-red-200 bg-red-50 p-[1.6rem] text-red-700">
      {{ store.error }}
    </div>

    <div v-if="store.detailLoading" class="flex items-center justify-center py-[6rem] text-[#616161]">
      <span class="animate-spin material-symbols-outlined mr-[1rem] text-[2.4rem] text-primary">progress_activity</span>
      Loading merchant...
    </div>

    <template v-else-if="m">
      <!-- Retired Plan Notice Banner (Issue 008) -->
      <div
        v-if="retiredPlanEvent"
        class="flex items-center gap-[1rem] rounded-[8px] border border-amber-200 bg-amber-50 p-[1.4rem] text-[1.3rem] text-amber-900"
      >
        <span class="material-symbols-outlined text-amber-700">history_edu</span>
        <p>
          <strong>Notice:</strong> This store was automatically moved from retired plan
          <strong class="font-mono text-amber-950">"{{ retiredPlanEvent.previousValue }}"</strong> to
          <strong class="font-mono text-amber-950">"{{ retiredPlanEvent.newValue || 'pro' }}"</strong>
          on {{ new Date(retiredPlanEvent.timestamp || retiredPlanEvent.createdAt).toLocaleDateString() }}
          due to plan retirement.
        </p>
      </div>

      <!-- ===== HEADER ===== -->
      <div class="rounded-[8px] bg-white p-[2rem] shadow-sm">
        <div class="flex flex-wrap items-start justify-between gap-[1.6rem]">
          <div class="flex items-center gap-[1.6rem]">
            <div class="flex h-[5.6rem] w-[5.6rem] items-center justify-center rounded-full bg-primary/10">
              <span class="material-symbols-outlined text-[3rem] text-primary">storefront</span>
            </div>
            <div>
              <div class="flex items-center gap-[0.8rem] flex-wrap">
                <h1 class="text-[2.2rem] font-[700] text-[#000]">{{ m.businessTradingName || "Untitled Merchant" }}</h1>
                <span :class="['inline-flex items-center rounded-full px-[1rem] py-[0.3rem] text-[1.2rem] font-[700]', classificationBadge(m.classification).class]">
                  {{ classificationBadge(m.classification).label }}
                </span>
              </div>
              <p class="mt-[0.2rem] text-[1.2rem] text-[#616161]">
                {{ m.code }}
                <span v-if="m.classificationReason" class="ml-2 text-slate-400">• {{ m.classificationReason }}</span>
              </p>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-[1rem]">
            <span :class="['inline-flex items-center rounded-full px-[1.2rem] py-[0.5rem] text-[1.3rem] font-[700]', complianceBadge(m.complianceReviewStatus).class]">
              {{ complianceBadge(m.complianceReviewStatus).label }}
            </span>
            <button
              :disabled="statusToggleLoading"
              :class="[
                'rounded-[8px] border px-[1.6rem] py-[0.8rem] text-[1.3rem] font-[700] transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                m.status
                  ? 'border-red-300 text-red-600 hover:bg-red-50'
                  : 'border-green-400 text-green-700 hover:bg-green-50',
              ]"
              @click="toggleStatus"
            >
              <span v-if="statusToggleLoading" class="animate-spin material-symbols-outlined align-middle text-[1.6rem]">progress_activity</span>
              <span v-else>{{ m.status ? "Deactivate" : "Activate" }}</span>
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-[0.4rem] rounded-[8px] bg-primary px-[1.6rem] py-[0.8rem] text-[1.3rem] font-[700] text-white transition-colors hover:bg-primary/90 cursor-pointer"
              @click="vfm.open('sendReminderModal')"
            >
              <span class="material-symbols-outlined text-[1.6rem]">forward_to_inbox</span>
              Send Reminder
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-[0.4rem] rounded-[8px] border border-amber-600 px-[1.6rem] py-[0.8rem] text-[1.3rem] font-[700] text-amber-700 transition-colors hover:bg-amber-50 cursor-pointer"
              @click="vfm.open('resetMerchantPasswordModal')"
            >
              <span class="material-symbols-outlined text-[1.6rem]">password</span>
              Reset Password
            </button>
            <button
              v-if="['NOT_SUBMITTED', 'REJECTED'].includes(m.complianceReviewStatus)"
              type="button"
              class="inline-flex items-center gap-[0.4rem] rounded-[8px] bg-emerald-600 px-[1.6rem] py-[0.8rem] text-[1.3rem] font-[700] text-white transition-colors hover:bg-emerald-700 cursor-pointer"
              @click="vfm.open('completeComplianceModal')"
            >
              <span class="material-symbols-outlined text-[1.6rem]">assignment_turned_in</span>
              Complete Compliance
            </button>
            <button
              v-if="m.inventoryTrackingEnabled === false"
              type="button"
              :disabled="inventoryEnabling"
              class="inline-flex items-center gap-[0.4rem] rounded-[8px] border border-blue-600 px-[1.6rem] py-[0.8rem] text-[1.3rem] font-[700] text-blue-700 transition-colors hover:bg-blue-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              @click="confirmEnableInventory"
            >
              <span v-if="inventoryEnabling" class="animate-spin material-symbols-outlined text-[1.6rem]">progress_activity</span>
              <span v-else class="material-symbols-outlined text-[1.6rem]">inventory_2</span>
              Enable Inventory
            </button>
            <NuxtLink
              :to="`/dashboard/product/import?tenantId=${m.id}`"
              class="inline-flex items-center gap-[0.4rem] rounded-[8px] border border-slate-300 px-[1.6rem] py-[0.8rem] text-[1.3rem] font-[700] text-slate-700 transition-colors hover:bg-slate-50"
            >
              <span class="material-symbols-outlined text-[1.6rem]">upload_file</span>
              Import Products
            </NuxtLink>
            <NuxtLink
              :to="`/dashboard/compliance/${m.id}`"
              class="inline-flex items-center gap-[0.4rem] rounded-[8px] border border-primary px-[1.6rem] py-[0.8rem] text-[1.3rem] font-[700] text-primary transition-colors hover:bg-primary/5"
            >
              <span class="material-symbols-outlined text-[1.6rem]">policy</span>
              View Compliance
            </NuxtLink>
          </div>
        </div>

        <!-- Stats row -->
        <div class="mt-[2rem] grid grid-cols-2 gap-[1.2rem] sm:grid-cols-4">
          <div class="rounded-[8px] border border-slate-100 p-[1.4rem]">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-[#616161]">Mode</p>
            <p class="mt-[0.4rem] font-[700] text-[#000] capitalize">{{ m.currentMode || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.4rem]">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-[#616161]">Account Status</p>
            <p :class="['mt-[0.4rem] font-[700]', m.status ? 'text-green-600' : 'text-red-500']">
              {{ m.status ? "Active" : "Inactive" }}
            </p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.4rem]">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-[#616161]">Live Access</p>
            <p :class="['mt-[0.4rem] font-[700]', m.canOperateInLiveMode ? 'text-green-600' : 'text-red-500']">
              {{ m.canOperateInLiveMode ? "Allowed" : "Blocked" }}
            </p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.4rem]">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-[#616161]">Member Since</p>
            <p class="mt-[0.4rem] font-[700] text-[#000]">{{ formatDate(m.createdAt) }}</p>
          </div>
        </div>

        <!-- Activation Funnel & Store Classification Row -->
        <div class="mt-[1.4rem] grid grid-cols-1 gap-[1.2rem] md:grid-cols-2">
          <div class="rounded-[8px] border border-slate-200 bg-slate-50/70 p-[1.4rem]">
            <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-[#616161]">Activation Funnel Step</p>
            <div class="mt-[0.6rem] flex items-center gap-[0.8rem] flex-wrap">
              <span class="inline-flex items-center rounded-full bg-blue-100 px-[1rem] py-[0.3rem] text-[1.3rem] font-[700] text-blue-900">
                {{ m.currentFunnelStepLabel || m.currentFunnelStep || "Signed Up" }}
              </span>
              <span
                v-if="m.daysInCurrentStep >= 3 && m.nextFunnelStep"
                class="inline-flex items-center rounded-full bg-amber-100 px-[0.9rem] py-[0.2rem] text-[1.2rem] font-[700] text-amber-800"
              >
                Stalled {{ m.daysInCurrentStep }} days
              </span>
            </div>
            <p v-if="m.nextFunnelStepLabel" class="mt-[0.5rem] text-[1.25rem] text-slate-600">
              Next Blocker: <strong class="text-slate-900">{{ m.nextFunnelStepLabel }}</strong>
            </p>
            <p v-else class="mt-[0.5rem] text-[1.25rem] font-[700] text-emerald-700">
              Fully Activated (First Paid Order completed)
            </p>
          </div>

          <div class="rounded-[8px] border border-slate-200 bg-slate-50/70 p-[1.4rem] flex flex-col justify-between">
            <div>
              <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-[#616161]">
                Store Classification
                <span v-if="m.classificationManualOverride" class="ml-1 text-[1.1rem] text-purple-700">(Manual Override)</span>
              </p>
              <p class="mt-[0.3rem] text-[1.2rem] text-slate-500">
                Internal and Test stores are excluded from the real merchant funnel and weekly digest.
              </p>
            </div>
            <div class="mt-[0.8rem] flex flex-wrap gap-[0.8rem]">
              <button
                type="button"
                :disabled="classificationUpdating || m.classification === 'REAL'"
                :class="[
                  'rounded-[6px] px-[1.2rem] py-[0.5rem] text-[1.2rem] font-[700] transition-colors',
                  m.classification === 'REAL'
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100',
                ]"
                @click="changeClassification('REAL')"
              >
                Real
              </button>
              <button
                type="button"
                :disabled="classificationUpdating || m.classification === 'INTERNAL'"
                :class="[
                  'rounded-[6px] px-[1.2rem] py-[0.5rem] text-[1.2rem] font-[700] transition-colors',
                  m.classification === 'INTERNAL'
                    ? 'bg-purple-600 text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100',
                ]"
                @click="changeClassification('INTERNAL')"
              >
                Internal
              </button>
              <button
                type="button"
                :disabled="classificationUpdating || m.classification === 'TEST'"
                :class="[
                  'rounded-[6px] px-[1.2rem] py-[0.5rem] text-[1.2rem] font-[700] transition-colors',
                  m.classification === 'TEST'
                    ? 'bg-slate-700 text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100',
                ]"
                @click="changeClassification('TEST')"
              >
                Test
              </button>
            </div>
          </div>
        </div>

        <!-- Compliance rejection banner -->
        <div
          v-if="m.complianceReviewStatus === 'REJECTED'"
          class="mt-[1.6rem] rounded-[8px] border border-red-200 bg-red-50 p-[1.4rem]"
        >
          <div class="flex items-center gap-[0.8rem]">
            <span class="material-symbols-outlined text-red-500">cancel</span>
            <p class="text-[1.3rem] font-[700] text-red-700">Compliance Rejected — {{ m.complianceRejectionCode }}</p>
          </div>
          <p v-if="m.complianceRejectionMessage" class="mt-[0.6rem] text-[1.3rem] text-red-600">
            {{ m.complianceRejectionMessage }}
          </p>
          <pre v-if="m.complianceNextSteps" class="mt-[0.6rem] whitespace-pre-wrap text-[1.2rem] text-red-500">{{ m.complianceNextSteps }}</pre>
        </div>

        <!-- Override banner -->
        <div
          v-if="m.complianceOverrideEnabled"
          class="mt-[1.6rem] flex items-center gap-[0.8rem] rounded-[8px] border border-purple-200 bg-purple-50 px-[1.4rem] py-[1rem]"
        >
          <span class="material-symbols-outlined text-purple-600">shield_with_heart</span>
          <p class="text-[1.3rem] font-[600] text-purple-800">
            Override Active: merchant can operate in Live Mode regardless of compliance status.
            <span v-if="m.complianceOverrideReason" class="font-normal"> — {{ m.complianceOverrideReason }}</span>
          </p>
        </div>
      </div>

      <!-- ===== MERCHANT DETAIL TABS ===== -->
      <div
        class="flex items-center gap-[0.6rem] border-b border-slate-200 bg-white px-[1.6rem] pt-[0.8rem] rounded-t-[8px] shadow-sm"
        role="tablist"
        aria-label="Merchant detail sections"
      >
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'profile'"
          :class="[
            'inline-flex items-center gap-[0.6rem] border-b-2 px-[1.4rem] py-[1rem] text-[1.4rem] font-[700] transition-colors cursor-pointer',
            activeTab === 'profile'
              ? 'border-primary text-primary'
              : 'border-transparent text-slate-500 hover:text-slate-800',
          ]"
          @click="setActiveTab('profile')"
        >
          <span class="material-symbols-outlined text-[1.8rem]">tune</span>
          Profile &amp; Settings
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'performance'"
          :class="[
            'inline-flex items-center gap-[0.6rem] border-b-2 px-[1.4rem] py-[1rem] text-[1.4rem] font-[700] transition-colors cursor-pointer',
            activeTab === 'performance'
              ? 'border-primary text-primary'
              : 'border-transparent text-slate-500 hover:text-slate-800',
          ]"
          @click="setActiveTab('performance')"
        >
          <span class="material-symbols-outlined text-[1.8rem]">monitoring</span>
          Performance
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'subscription'"
          :class="[
            'inline-flex items-center gap-[0.6rem] border-b-2 px-[1.4rem] py-[1rem] text-[1.4rem] font-[700] transition-colors cursor-pointer',
            activeTab === 'subscription'
              ? 'border-primary text-primary'
              : 'border-transparent text-slate-500 hover:text-slate-800',
          ]"
          @click="setActiveTab('subscription')"
        >
          <span class="material-symbols-outlined text-[1.8rem]">workspace_premium</span>
          Subscription
        </button>
      </div>

      <template v-if="activeTab === 'profile'">
      <!-- Staff Compliance Completion Card -->
      <div
        v-if="['NOT_SUBMITTED', 'REJECTED'].includes(m.complianceReviewStatus)"
        class="rounded-[8px] border border-blue-200 bg-blue-50/70 p-[2rem] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-[1.6rem]"
      >
        <div class="flex items-start gap-[1.2rem]">
          <div class="flex h-[4rem] w-[4rem] shrink-0 items-center justify-center rounded-full bg-blue-100 text-primary">
            <span class="material-symbols-outlined text-[2.2rem]">support_agent</span>
          </div>
          <div>
            <h3 class="text-[1.6rem] font-[700] text-slate-900">Staff-Assisted Compliance Completion</h3>
            <p class="mt-[0.2rem] text-[1.3rem] text-slate-600">
              Complete business profile, contact details, and owner KYC on behalf of this merchant to submit for review.
            </p>
          </div>
        </div>
        <button
          type="button"
          class="inline-flex shrink-0 items-center gap-[0.6rem] rounded-[8px] bg-primary px-[2rem] py-[1rem] text-[1.4rem] font-[700] text-white shadow-sm hover:bg-blue-700 cursor-pointer"
          @click="vfm.open('completeComplianceModal')"
        >
          <span class="material-symbols-outlined text-[1.8rem]">edit_document</span>
          Fill & Submit Compliance
        </button>
      </div>

      <!-- ===== BUSINESS PROFILE ===== -->
      <div class="rounded-[8px] bg-white shadow-sm">
        <div class="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-[2rem] py-[1.4rem]">
          <div class="flex items-center gap-[1rem]">
            <span class="material-symbols-outlined text-primary">storefront</span>
            <h2 class="text-[1.6rem] font-[700] text-[#000]">Business Profile</h2>
            <span :class="['inline-flex items-center rounded-full px-[1rem] py-[0.2rem] text-[1.2rem] font-[700]', getProfileStatus(m).class]">
              {{ getProfileStatus(m).label }}
            </span>
          </div>
          <button
            type="button"
            class="inline-flex items-center gap-[0.4rem] rounded-[8px] bg-primary px-[1.4rem] py-[0.6rem] text-[1.3rem] font-[700] text-white transition-colors hover:bg-primary/90 cursor-pointer"
            @click="vfm.open('updateBusinessProfileModal')"
          >
            <span class="material-symbols-outlined text-[1.6rem]">edit</span>
            Update Business Profile
          </button>
        </div>
        <div class="grid grid-cols-2 gap-[1.2rem] p-[1.6rem]">
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Trading Name</p>
            <p class="font-[500] text-[#000]">{{ m.businessTradingName || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Business Type</p>
            <p class="font-[500] capitalize text-[#000]">{{ m.businessType || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Industry</p>
            <p class="font-[500] capitalize text-[#000]">{{ m.industry || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Registration Number</p>
            <p class="font-[500] text-[#000]">{{ m.businessRegistrationNumber || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Tax ID Number</p>
            <p class="font-[500] text-[#000]">{{ m.businessTaxIdNumber || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Expected Monthly Income</p>
            <p class="font-[500] text-[#000]">{{ m.businessExpectedMonthlyIncome ? formatToMoney(m.businessExpectedMonthlyIncome) : "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Staff Size</p>
            <p class="font-[500] text-[#000]">{{ m.staffSize ?? "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <div class="mb-[0.4rem] flex flex-wrap items-center justify-between gap-[0.6rem]">
              <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Store Link</p>
              <span :class="['inline-flex items-center rounded-full px-[0.8rem] py-[0.15rem] text-[1.1rem] font-[700]', storefrontModeBadge(normalizedStorefrontMode).class]">
                {{ storefrontModeBadge(normalizedStorefrontMode).label }}
              </span>
            </div>
            <a v-if="m.storefrontUrl" :href="m.storefrontUrl" target="_blank" rel="noopener noreferrer" class="break-all font-[500] text-primary underline hover:no-underline">
              {{ m.storefrontUrl }}
            </a>
            <p v-else class="font-[500] text-[#000]">—</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Website</p>
            <a v-if="m.website" :href="m.website" target="_blank" rel="noopener noreferrer" class="break-all font-[500] text-primary underline hover:no-underline">
              {{ m.website }}
            </a>
            <p v-else class="font-[500] text-[#000]">—</p>
          </div>
          <div class="col-span-2 rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Business Description</p>
            <p class="font-[500] text-[#000]">{{ m.businessDescription || "—" }}</p>
          </div>
          <div class="col-span-2 rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">CAC Document</p>
            <DashboardCredentialDocumentLink label="CAC Document" :file-id="m.cacDocumentFileId" :on-file="m.cacDocumentOnFile" />
          </div>
        </div>
      </div>

      <!-- ===== BUSINESS CONTACT ===== -->
      <div class="rounded-[8px] bg-white shadow-sm">
        <div class="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-[2rem] py-[1.4rem]">
          <div class="flex items-center gap-[1rem]">
            <span class="material-symbols-outlined text-primary">contact_mail</span>
            <h2 class="text-[1.6rem] font-[700] text-[#000]">Business Contact</h2>
            <span :class="['inline-flex items-center rounded-full px-[1rem] py-[0.2rem] text-[1.2rem] font-[700]', getContactStatus(m).class]">
              {{ getContactStatus(m).label }}
            </span>
          </div>
          <button
            type="button"
            class="inline-flex items-center gap-[0.4rem] rounded-[8px] bg-primary px-[1.4rem] py-[0.6rem] text-[1.3rem] font-[700] text-white transition-colors hover:bg-primary/90 cursor-pointer"
            @click="vfm.open('updateBusinessContactModal')"
          >
            <span class="material-symbols-outlined text-[1.6rem]">edit</span>
            Update Business Contact
          </button>
        </div>
        <div class="grid grid-cols-2 gap-[1.2rem] p-[1.6rem]">
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Primary Phone</p>
            <p class="font-[500] text-[#000]">{{ m.businessPrimaryPhoneNumber || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Secondary Phone</p>
            <p class="font-[500] text-[#000]">{{ m.businessSecondaryPhoneNumber || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Support Email</p>
            <p class="font-[500] text-[#000]">{{ m.businessSupportEmailAddress || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">General Email</p>
            <p class="font-[500] text-[#000]">{{ m.businessGeneralEmailAddress || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Country</p>
            <p class="font-[500] text-[#000]">{{ m.businessCountry || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">State / City</p>
            <p class="font-[500] text-[#000]">{{ [m.businessState, m.businessCity].filter(Boolean).join(", ") || "—" }}</p>
          </div>
          <div class="col-span-2 rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Business Address</p>
            <p class="font-[500] text-[#000]">{{ m.businessAddress || "—" }}</p>
          </div>
        </div>
      </div>

      <!-- ===== STORE SETTINGS ===== -->
      <div class="rounded-[8px] bg-white shadow-sm">
        <div class="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-[2rem] py-[1.4rem]">
          <div class="flex items-center gap-[1rem]">
            <span class="material-symbols-outlined text-primary">store</span>
            <h2 class="text-[1.6rem] font-[700] text-[#000]">Store Settings</h2>
            <span
              v-if="store.storeSettings?.costingMethod"
              class="inline-flex items-center rounded-full bg-slate-100 px-[1rem] py-[0.2rem] text-[1.2rem] font-[700] text-slate-700"
            >
              {{ store.storeSettings.costingMethod === 'WEIGHTED_AVERAGE' ? 'Weighted Average' : store.storeSettings.costingMethod }}
            </span>
          </div>
          <button
            type="button"
            class="inline-flex items-center gap-[0.4rem] rounded-[8px] bg-primary px-[1.4rem] py-[0.6rem] text-[1.3rem] font-[700] text-white transition-colors hover:bg-primary/90 cursor-pointer"
            @click="vfm.open('updateStoreSettingsModal')"
          >
            <span class="material-symbols-outlined text-[1.6rem]">edit</span>
            Update Store Settings
          </button>
        </div>

        <div v-if="store.storeSettingsLoading" class="flex items-center justify-center py-[4rem] text-[#616161]">
          <span class="animate-spin material-symbols-outlined mr-[1rem] text-[2.4rem] text-primary">progress_activity</span>
          Loading store settings...
        </div>

        <div v-else class="p-[2rem] space-y-[2.4rem]">
          <!-- Configuration & Preferences -->
          <div>
            <h3 class="text-[1.3rem] font-[700] text-slate-800 uppercase tracking-wider mb-[1.2rem] flex items-center gap-[0.6rem]">
              <span class="material-symbols-outlined text-[1.8rem] text-primary">tune</span>
              Configuration & Regional Preferences
            </h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-[1.2rem]">
              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Store Web Address (Subdomain)</p>
                <div v-if="store.storeSettings?.slug || m.slug" class="flex items-center gap-[0.6rem]">
                  <span class="font-[600] text-[#000]">{{ store.storeSettings?.slug || m.slug }}</span>
                  <a
                    :href="`https://${store.storeSettings?.slug || m.slug}.shopsynch.com`"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center text-primary hover:text-primary/80"
                    title="Open Storefront"
                  >
                    <span class="material-symbols-outlined text-[1.6rem]">open_in_new</span>
                  </a>
                </div>
                <p v-else class="font-[500] text-[#000]">—</p>
              </div>

              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Currency</p>
                <p class="font-[500] text-[#000]">{{ store.storeSettings?.currency || m.currency || "NGN" }}</p>
              </div>

              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Timezone</p>
                <p class="font-[500] text-[#000]">{{ store.storeSettings?.timezone || m.timezone || "Africa/Lagos" }}</p>
              </div>

              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <div class="flex items-center justify-between mb-[0.4rem]">
                  <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Costing Method</p>
                  <span
                    v-if="store.storeSettings?.costingMethodLocked"
                    class="text-[1rem] font-[700] uppercase tracking-wider text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded"
                  >
                    Locked
                  </span>
                </div>
                <p class="font-[500] text-[#000]">
                  {{ store.storeSettings?.costingMethod === 'WEIGHTED_AVERAGE' ? 'Weighted Average' : (store.storeSettings?.costingMethod || 'Weighted Average') }}
                </p>
              </div>
            </div>
          </div>

          <!-- Storefront & Custom Domain (Read-Only) -->
          <div class="border-t border-slate-100 pt-[2rem]">
            <div class="mb-[1.2rem] flex flex-wrap items-center justify-between gap-[0.8rem]">
              <h3 class="text-[1.3rem] font-[700] text-slate-800 uppercase tracking-wider flex items-center gap-[0.6rem]">
                <span class="material-symbols-outlined text-[1.8rem] text-primary">public</span>
                Storefront &amp; Custom Domain
              </h3>
              <span class="inline-flex items-center gap-[0.4rem] rounded-full bg-slate-100 px-[1rem] py-[0.2rem] text-[1.1rem] font-[600] text-slate-600">
                <span class="material-symbols-outlined text-[1.4rem]">lock</span>
                Read-only · Managed by merchant
              </span>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-[1.2rem]">
              <!-- Storefront Mode & External Storefront URL -->
              <div class="rounded-[8px] border border-slate-100 p-[1.2rem] space-y-[1rem]">
                <div>
                  <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Storefront Mode</p>
                  <div class="flex flex-wrap items-center gap-[0.8rem]">
                    <span :class="['inline-flex items-center rounded-full px-[1rem] py-[0.25rem] text-[1.2rem] font-[700]', storefrontModeBadge(normalizedStorefrontMode).class]">
                      {{ storefrontModeBadge(normalizedStorefrontMode).label }}
                    </span>
                    <span class="text-[1.2rem] text-slate-500">
                      {{ normalizedStorefrontMode === 'EXTERNAL' ? 'Merchant uses an external storefront.' : 'ShopSync hosts this storefront.' }}
                    </span>
                  </div>
                </div>

                <div v-if="normalizedStorefrontMode === 'EXTERNAL'" class="border-t border-slate-100 pt-[1rem]">
                  <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">External Storefront URL</p>
                  <div v-if="m.externalStorefrontUrl" class="flex flex-wrap items-center gap-[0.6rem]">
                    <a
                      :href="m.externalStorefrontUrl"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="inline-flex items-center gap-[0.4rem] break-all font-[500] text-primary underline hover:no-underline"
                    >
                      {{ m.externalStorefrontUrl }}
                      <span class="material-symbols-outlined text-[1.5rem] shrink-0">open_in_new</span>
                    </a>
                    <button
                      type="button"
                      class="inline-flex items-center gap-[0.2rem] rounded-[6px] border border-slate-200 px-[0.7rem] py-[0.25rem] text-[1.1rem] font-[600] text-slate-600 hover:bg-slate-50 cursor-pointer"
                      title="Copy External Storefront URL"
                      @click="copyText(m.externalStorefrontUrl, 'External storefront URL')"
                    >
                      <span class="material-symbols-outlined text-[1.4rem]">content_copy</span>
                      Copy
                    </button>
                  </div>
                  <p v-else class="text-[1.3rem] italic text-slate-400">No external storefront URL configured.</p>
                </div>
              </div>

              <!-- Hosted Custom Domain -->
              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <div class="mb-[0.6rem] flex flex-wrap items-center justify-between gap-[0.6rem]">
                  <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Hosted Custom Domain</p>
                  <span
                    v-if="m.customDomainStatus"
                    :class="['inline-flex items-center rounded-full px-[0.9rem] py-[0.2rem] text-[1.15rem] font-[700]', customDomainStatusBadge(m.customDomainStatus).class]"
                  >
                    {{ customDomainStatusBadge(m.customDomainStatus).label }}
                  </span>
                </div>

                <template v-if="m.customDomain">
                  <div class="flex flex-wrap items-center gap-[0.6rem]">
                    <a
                      v-if="m.customDomainStatus === 'VERIFIED'"
                      :href="`https://${m.customDomain}`"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="inline-flex items-center gap-[0.4rem] break-all font-mono font-[600] text-primary underline hover:no-underline"
                    >
                      {{ m.customDomain }}
                      <span class="material-symbols-outlined text-[1.5rem] shrink-0">open_in_new</span>
                    </a>
                    <span v-else class="break-all font-mono font-[600] text-[#000]">
                      {{ m.customDomain }}
                    </span>
                    <button
                      type="button"
                      class="inline-flex items-center gap-[0.2rem] rounded-[6px] border border-slate-200 px-[0.7rem] py-[0.25rem] text-[1.1rem] font-[600] text-slate-600 hover:bg-slate-50 cursor-pointer"
                      title="Copy Custom Domain"
                      @click="copyText(m.customDomain, 'Custom domain')"
                    >
                      <span class="material-symbols-outlined text-[1.4rem]">content_copy</span>
                      Copy
                    </button>
                  </div>

                  <p
                    v-if="m.customDomainStatus === 'VERIFIED' && m.customDomainVerifiedAt"
                    class="mt-[0.6rem] flex items-center gap-[0.4rem] text-[1.2rem] text-emerald-700"
                  >
                    <span class="material-symbols-outlined text-[1.5rem]">verified</span>
                    Verified {{ formatDateTime(m.customDomainVerifiedAt) }}
                  </p>

                  <div
                    v-if="m.customDomainStatus === 'FAILED' && m.customDomainFailureReason"
                    class="mt-[0.8rem] flex items-start gap-[0.6rem] rounded-[6px] border border-red-200 bg-red-50 px-[1rem] py-[0.8rem] text-[1.25rem] text-red-700"
                  >
                    <span class="material-symbols-outlined text-[1.6rem] text-red-500 shrink-0 mt-[0.1rem]">error</span>
                    <p class="break-words">
                      <span class="font-[700]">Verification failed:</span>
                      {{ m.customDomainFailureReason }}
                    </p>
                  </div>
                </template>

                <p v-else-if="m.customDomainStatus === 'REMOVED'" class="text-[1.3rem] italic text-slate-500">
                  Custom domain was removed by the merchant.
                </p>

                <p v-else class="text-[1.3rem] italic text-slate-400">
                  No custom domain configured.
                </p>
              </div>
            </div>
          </div>

          <!-- Branding -->
          <div class="border-t border-slate-100 pt-[2rem]">
            <h3 class="text-[1.3rem] font-[700] text-slate-800 uppercase tracking-wider mb-[1.2rem] flex items-center gap-[0.6rem]">
              <span class="material-symbols-outlined text-[1.8rem] text-primary">palette</span>
              Branding & Visual Identity
            </h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-[1.2rem]">
              <div class="rounded-[8px] border border-slate-100 p-[1.2rem] flex items-center gap-[1.2rem]">
                <div class="w-[4.4rem] h-[4.4rem] rounded-[6px] border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                  <img
                    v-if="store.storeSettings?.branding?.logoUrl || m.logo"
                    :src="store.storeSettings?.branding?.logoUrl || m.logo"
                    alt="Logo"
                    class="w-full h-full object-contain p-1"
                  >
                  <span v-else class="material-symbols-outlined text-[2.4rem] text-slate-300">image</span>
                </div>
                <div class="min-w-0">
                  <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Logo</p>
                  <p v-if="store.storeSettings?.branding?.logoUrl || m.logo" class="text-[1.2rem] text-emerald-600 font-[600] truncate">Uploaded</p>
                  <p v-else class="text-[1.2rem] text-slate-400 italic">None</p>
                </div>
              </div>

              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Primary Color</p>
                <div class="flex items-center gap-[0.8rem]">
                  <span
                    class="w-[2rem] h-[2rem] rounded-full border border-slate-200 shrink-0"
                    :style="{ backgroundColor: store.storeSettings?.branding?.primaryColor || m.primaryColor || '#003366' }"
                  />
                  <span class="font-mono font-[600] text-[#000]">{{ store.storeSettings?.branding?.primaryColor || m.primaryColor || "#003366" }}</span>
                </div>
              </div>

              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Accent Color</p>
                <div class="flex items-center gap-[0.8rem]">
                  <span
                    class="w-[2rem] h-[2rem] rounded-full border border-slate-200 shrink-0"
                    :style="{ backgroundColor: store.storeSettings?.branding?.accentColor || m.accentColor || '#FF6B00' }"
                  />
                  <span class="font-mono font-[600] text-[#000]">{{ store.storeSettings?.branding?.accentColor || m.accentColor || "#FF6B00" }}</span>
                </div>
              </div>

              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Font Family</p>
                <p class="font-[500] text-[#000]">{{ store.storeSettings?.branding?.fontFamily || m.fontFamily || "Inter" }}</p>
              </div>
            </div>
          </div>

          <!-- Social Media -->
          <div class="border-t border-slate-100 pt-[2rem]">
            <h3 class="text-[1.3rem] font-[700] text-slate-800 uppercase tracking-wider mb-[1.2rem] flex items-center gap-[0.6rem]">
              <span class="material-symbols-outlined text-[1.8rem] text-primary">language</span>
              Social Media Links
            </h3>
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-[1.2rem]">
              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Instagram</p>
                <a
                  v-if="store.storeSettings?.contact?.instagramUrl || m.instagramUrl"
                  :href="store.storeSettings?.contact?.instagramUrl || m.instagramUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-primary hover:underline text-[1.3rem] font-[500] truncate block"
                >
                  View Link
                </a>
                <span v-else class="text-slate-400 italic text-[1.2rem]">Not set</span>
              </div>

              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Facebook</p>
                <a
                  v-if="store.storeSettings?.contact?.facebookUrl || m.facebookUrl"
                  :href="store.storeSettings?.contact?.facebookUrl || m.facebookUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-primary hover:underline text-[1.3rem] font-[500] truncate block"
                >
                  View Link
                </a>
                <span v-else class="text-slate-400 italic text-[1.2rem]">Not set</span>
              </div>

              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">X (Twitter)</p>
                <a
                  v-if="store.storeSettings?.contact?.twitterUrl || m.twitterUrl"
                  :href="store.storeSettings?.contact?.twitterUrl || m.twitterUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-primary hover:underline text-[1.3rem] font-[500] truncate block"
                >
                  View Link
                </a>
                <span v-else class="text-slate-400 italic text-[1.2rem]">Not set</span>
              </div>

              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">YouTube</p>
                <a
                  v-if="store.storeSettings?.contact?.youtubeUrl || m.youtubeUrl"
                  :href="store.storeSettings?.contact?.youtubeUrl || m.youtubeUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-primary hover:underline text-[1.3rem] font-[500] truncate block"
                >
                  View Link
                </a>
                <span v-else class="text-slate-400 italic text-[1.2rem]">Not set</span>
              </div>

              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">LinkedIn</p>
                <a
                  v-if="store.storeSettings?.contact?.linkedinUrl || m.linkedinUrl"
                  :href="store.storeSettings?.contact?.linkedinUrl || m.linkedinUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-primary hover:underline text-[1.3rem] font-[500] truncate block"
                >
                  View Link
                </a>
                <span v-else class="text-slate-400 italic text-[1.2rem]">Not set</span>
              </div>

              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">TikTok</p>
                <a
                  v-if="store.storeSettings?.contact?.tiktokUrl || m.tiktokUrl"
                  :href="store.storeSettings?.contact?.tiktokUrl || m.tiktokUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-primary hover:underline text-[1.3rem] font-[500] truncate block"
                >
                  View Link
                </a>
                <span v-else class="text-slate-400 italic text-[1.2rem]">Not set</span>
              </div>
            </div>
          </div>

          <!-- SEO & Search -->
          <div class="border-t border-slate-100 pt-[2rem]">
            <h3 class="text-[1.3rem] font-[700] text-slate-800 uppercase tracking-wider mb-[1.2rem] flex items-center gap-[0.6rem]">
              <span class="material-symbols-outlined text-[1.8rem] text-primary">search</span>
              SEO & Search Crawling Metadata
            </h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-[1.2rem]">
              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">SEO Meta Title</p>
                <p class="font-[500] text-[#000]">{{ store.storeSettings?.seo?.title || m.seoTitle || "—" }}</p>
              </div>

              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Google Site Verification</p>
                <p class="font-mono font-[500] text-[#000]">{{ store.storeSettings?.seo?.googleSiteVerification || m.googleSiteVerification || "—" }}</p>
              </div>

              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Search Keywords</p>
                <p class="font-[500] text-[#000]">{{ store.storeSettings?.seo?.keywords || m.seoKeywords || "—" }}</p>
              </div>

              <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Social Share Image</p>
                <a
                  v-if="store.storeSettings?.seo?.socialShareImage || m.socialShareImage"
                  :href="store.storeSettings?.seo?.socialShareImage || m.socialShareImage"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-[0.4rem] font-[600] text-primary underline hover:no-underline"
                >
                  <span class="material-symbols-outlined text-[1.6rem]">open_in_new</span>
                  View Share Image
                </a>
                <p v-else class="text-slate-400 italic">Not set</p>
              </div>

              <div class="col-span-1 sm:col-span-2 rounded-[8px] border border-slate-100 p-[1.2rem]">
                <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">SEO Meta Description</p>
                <p class="font-[500] text-[#000]">{{ store.storeSettings?.seo?.description || m.seoDescription || "—" }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ===== STOREFRONT GROWTH CONTROLS ===== -->
      <div class="rounded-[8px] bg-white shadow-sm">
        <div class="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-[2rem] py-[1.4rem]">
          <div class="flex items-center gap-[1rem]">
            <span class="material-symbols-outlined text-primary">trending_up</span>
            <h2 class="text-[1.6rem] font-[700] text-[#000]">Storefront Growth Controls</h2>
          </div>
          <NuxtLink
            to="/dashboard/growth"
            class="inline-flex items-center gap-[0.4rem] text-[1.3rem] font-[600] text-primary hover:underline"
          >
            <span>Open Growth Dashboard</span>
            <span class="material-symbols-outlined text-[1.5rem]">arrow_forward</span>
          </NuxtLink>
        </div>

        <div class="grid grid-cols-1 gap-[1.6rem] p-[2rem] md:grid-cols-2">
          <!-- Paid White-Label Add-On -->
          <div class="rounded-[8px] border border-slate-200 p-[1.6rem] flex flex-col justify-between gap-[1.2rem]">
            <div>
              <div class="flex items-center justify-between gap-[0.8rem]">
                <h3 class="text-[1.4rem] font-[700] text-[#121212]">
                  Hide &ldquo;Powered by ShopSynch&rdquo; badge (Paid Add-On)
                </h3>
                <span
                  :class="
                    hidePoweredByBadgeToggle
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-100 text-slate-600'
                  "
                  class="inline-flex shrink-0 items-center rounded-full px-[1rem] py-[0.2rem] text-[1.15rem] font-[700]"
                >
                  {{ hidePoweredByBadgeToggle ? "Hidden (White-Label)" : "Visible" }}
                </span>
              </div>
              <p class="mt-[0.6rem] text-[1.25rem] text-[#616161]">
                Grants or revokes the paid white-label add-on that removes the &ldquo;Powered by ShopSynch&rdquo; badge from this merchant&rsquo;s storefront and customer emails regardless of plan tier.
              </p>
            </div>

            <div class="flex items-center justify-between border-t border-slate-100 pt-[1.2rem]">
              <label class="inline-flex cursor-pointer items-center gap-[0.8rem] select-none">
                <input
                  :checked="hidePoweredByBadgeToggle"
                  type="checkbox"
                  class="h-[1.8rem] w-[1.8rem] rounded border-slate-300 text-primary focus:ring-primary"
                  :disabled="growthStore.updatingPoweredByBadge"
                  @change="handleTogglePoweredByBadge($event.target.checked)"
                >
                <span class="text-[1.3rem] font-[600] text-[#121212]">
                  {{ hidePoweredByBadgeToggle ? "Badge is hidden" : "Hide badge on storefront & emails" }}
                </span>
              </label>
              <span
                v-if="growthStore.updatingPoweredByBadge"
                class="inline-flex items-center gap-[0.4rem] text-[1.2rem] text-[#616161]"
              >
                <span class="material-symbols-outlined animate-spin text-[1.6rem] text-primary">progress_activity</span>
                Saving...
              </span>
            </div>
          </div>

          <!-- Official Demo Store -->
          <div class="rounded-[8px] border border-slate-200 p-[1.6rem] flex flex-col justify-between gap-[1.2rem]">
            <div>
              <div class="flex items-center justify-between gap-[0.8rem]">
                <h3 class="text-[1.4rem] font-[700] text-[#121212]">
                  Official Demo Store
                </h3>
                <span
                  :class="
                    isDemoStoreToggle
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-slate-100 text-slate-600'
                  "
                  class="inline-flex shrink-0 items-center rounded-full px-[1rem] py-[0.2rem] text-[1.15rem] font-[700]"
                >
                  {{ isDemoStoreToggle ? `Demo · ${demoModeLabels[demoModeSelection] || demoModeSelection}` : "Standard Store" }}
                </span>
              </div>
              <p class="mt-[0.6rem] text-[1.25rem] text-[#616161]">
                Flag this tenant as an official ShopSynch showcase storefront and assign its commerce mode.
              </p>

              <div class="mt-[1.2rem] space-y-[1rem]">
                <label class="inline-flex cursor-pointer items-center gap-[0.8rem] select-none">
                  <input
                    v-model="isDemoStoreToggle"
                    type="checkbox"
                    class="h-[1.8rem] w-[1.8rem] rounded border-slate-300 text-primary focus:ring-primary"
                    :disabled="growthStore.updatingDemoStore"
                  >
                  <span class="text-[1.3rem] font-[600] text-[#121212]">
                    Enable Official Demo Store flag
                  </span>
                </label>

                <div v-if="isDemoStoreToggle">
                  <BaseSelectInput
                    v-model="demoModeSelection"
                    :options="demoModeSelectOptions"
                    label="Demo Commerce Mode"
                    :disabled="growthStore.updatingDemoStore"
                  />
                </div>

                <p
                  v-if="demoStoreValidationError"
                  class="text-[1.25rem] font-[600] text-red-600"
                >
                  {{ demoStoreValidationError }}
                </p>
              </div>
            </div>

            <div class="flex justify-end border-t border-slate-100 pt-[1.2rem]">
              <BaseButton
                size="sm"
                radius="8px"
                variant="primary"
                :loading="growthStore.updatingDemoStore"
                @click="handleSaveDemoStore"
              >
                Save Demo Settings
              </BaseButton>
            </div>
          </div>
        </div>
      </div>

      <!-- ===== OWNER ===== -->
      <div class="rounded-[8px] bg-white shadow-sm">
        <div class="flex items-center gap-[1rem] border-b border-slate-100 bg-slate-50 px-[2rem] py-[1.4rem]">
          <span class="material-symbols-outlined text-primary">person</span>
          <h2 class="text-[1.6rem] font-[700] text-[#000]">Owner</h2>
        </div>
        <div v-if="m.owner" class="grid grid-cols-2 gap-[1.2rem] p-[1.6rem]">
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Full Name</p>
            <p class="font-[500] text-[#000]">{{ m.owner.fullName || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Email Address</p>
            <p class="font-[500] text-[#000]">{{ m.owner.email || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Phone Number</p>
            <p class="font-[500] text-[#000]">{{ m.owner.phoneNumber || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Account Status</p>
            <p :class="['font-[700] capitalize', m.owner.status === 'active' ? 'text-green-600' : 'text-red-500']">
              {{ m.owner.status || "—" }}
            </p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Email Verified</p>
            <p :class="['font-[700]', m.owner.emailVerified ? 'text-green-600' : 'text-red-500']">
              {{ m.owner.emailVerified ? "Verified" : "Not Verified" }}
            </p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">2FA Enabled</p>
            <p :class="['font-[700]', m.owner.twoFactorEnabled ? 'text-green-600' : 'text-slate-400']">
              {{ m.owner.twoFactorEnabled ? "Enabled" : "Disabled" }}
            </p>
          </div>
        </div>
        <p v-else class="p-[1.6rem] italic text-slate-400">No owner information available.</p>
      </div>

      <!-- ===== KYC / IDENTITY VERIFICATION ===== -->
      <div class="rounded-[8px] bg-white shadow-sm">
        <div class="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-[2rem] py-[1.4rem]">
          <div class="flex items-center gap-[1rem]">
            <span class="material-symbols-outlined text-primary">verified_user</span>
            <h2 class="text-[1.6rem] font-[700] text-[#000]">Owner KYC / Identity Details</h2>
            <span :class="['inline-flex items-center rounded-full px-[1rem] py-[0.2rem] text-[1.2rem] font-[700]', getKycStatus(m).class]">
              {{ getKycStatus(m).label }}
            </span>
          </div>
          <button
            type="button"
            class="inline-flex items-center gap-[0.4rem] rounded-[8px] bg-primary px-[1.4rem] py-[0.6rem] text-[1.3rem] font-[700] text-white transition-colors hover:bg-primary/90 cursor-pointer"
            @click="vfm.open('updateOwnerKycModal')"
          >
            <span class="material-symbols-outlined text-[1.6rem]">edit</span>
            Update KYC
          </button>
        </div>
        <div v-if="m.owner" class="grid grid-cols-2 gap-[1.2rem] p-[1.6rem]">
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">First Name</p>
            <p class="font-[500] text-[#000]">{{ m.owner.firstName || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Last Name</p>
            <p class="font-[500] text-[#000]">{{ m.owner.lastName || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Other Name</p>
            <p class="font-[500] text-[#000]">{{ m.owner.otherName || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Date of Birth</p>
            <p class="font-[500] text-[#000]">{{ m.owner.dateOfBirth ? formatDate(m.owner.dateOfBirth) : "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Nationality</p>
            <p class="font-[500] text-[#000]">{{ m.owner.nationality || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">ID Type</p>
            <p class="font-[500] uppercase text-[#000]">{{ m.owner.idType || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">ID Number</p>
            <p class="font-[500] font-mono text-[#000]">{{ m.owner.idNumber || "—" }}</p>
          </div>
          <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
            <p class="mb-[0.4rem] text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Address</p>
            <p class="font-[500] text-[#000]">{{ m.owner.address || "—" }}</p>
          </div>

          <!-- Documents / Links -->
          <div class="col-span-2 grid grid-cols-1 md:grid-cols-3 gap-[1.2rem]">
            <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
              <div class="flex items-center justify-between mb-[0.4rem]">
                <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">ID Document</p>
                <span v-if="m.owner.idDocumentVerified" class="text-[1.1rem] font-[700] text-emerald-600">Verified</span>
              </div>
              <DashboardCredentialDocumentLink label="ID Document" :file-id="m.owner.idDocumentFileId" :on-file="m.owner.idDocumentOnFile" />
            </div>

            <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
              <div class="flex items-center justify-between mb-[0.4rem]">
                <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Owner Photo / Selfie</p>
                <span v-if="m.owner.profileImageVerified" class="text-[1.1rem] font-[700] text-emerald-600">Verified</span>
              </div>
              <DashboardCredentialDocumentLink label="Photo" :file-id="m.owner.profileFileId" :on-file="m.owner.profileImageOnFile" />
            </div>

            <div class="rounded-[8px] border border-slate-100 p-[1.2rem]">
              <div class="flex items-center justify-between mb-[0.4rem]">
                <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Proof of Address</p>
                <span v-if="m.owner.proofOfAddressVerified" class="text-[1.1rem] font-[700] text-emerald-600">Verified</span>
              </div>
              <DashboardCredentialDocumentLink label="Proof of Address" :file-id="m.owner.proofOfAddressFileId" :on-file="m.owner.proofOfAddressOnFile" />
            </div>
          </div>
        </div>
        <p v-else class="p-[1.6rem] italic text-slate-400">No owner information available.</p>
      </div>

      <!-- ===== BANK ACCOUNT / PAYMENT SECRETS ===== -->
      <div class="rounded-[8px] bg-white shadow-sm">
        <div class="flex items-center gap-[1rem] border-b border-slate-100 bg-slate-50 px-[2rem] py-[1.4rem]">
          <span class="material-symbols-outlined text-primary">account_balance</span>
          <h2 class="text-[1.6rem] font-[700] text-[#000]">Payment Gateway Secrets</h2>
        </div>
        <div class="p-[1.6rem]">
          <div v-if="store.paymentSecrets.length" class="space-y-[1rem]">
            <div
              v-for="secret in store.paymentSecrets"
              :key="secret.id"
              class="grid grid-cols-3 items-center gap-[1.2rem] rounded-[8px] border border-slate-100 p-[1.4rem]"
            >
              <div>
                <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Gateway</p>
                <p class="mt-[0.4rem] font-[700] text-[#000]">{{ secret.gateway }}</p>
              </div>
              <div>
                <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Live Secret</p>
                <p :class="['mt-[0.4rem] font-[700]', secret.hasLiveSecret ? 'text-green-600' : 'text-red-500']">
                  {{ secret.hasLiveSecret ? "Configured" : "Missing" }}
                </p>
              </div>
              <div>
                <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Test Secret</p>
                <p :class="['mt-[0.4rem] font-[700]', secret.hasTestSecret ? 'text-green-600' : 'text-slate-400']">
                  {{ secret.hasTestSecret ? "Configured" : "Missing" }}
                </p>
              </div>
            </div>
          </div>
          <p v-else class="italic text-slate-400">No payment gateway secrets available.</p>
        </div>
      </div>

      <!-- ===== SETTLEMENT BANK ACCOUNTS ===== -->
      <div class="rounded-[8px] bg-white shadow-sm">
        <div class="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-[2rem] py-[1.4rem]">
          <div class="flex items-center gap-[1rem]">
            <span class="material-symbols-outlined text-primary">account_balance_wallet</span>
            <h2 class="text-[1.6rem] font-[700] text-[#000]">Settlement Bank Accounts</h2>
          </div>
          <div class="flex flex-wrap items-center gap-[0.8rem]">
            <button
              v-if="store.bankAccounts.length"
              type="button"
              :disabled="generatingSubaccount"
              class="inline-flex items-center gap-[0.4rem] rounded-[8px] border border-emerald-600 bg-emerald-50 px-[1.4rem] py-[0.6rem] text-[1.3rem] font-[700] text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
              @click="handleGenerateLiveSubaccount('PAYSTACK')"
            >
              <span
                class="material-symbols-outlined text-[1.6rem]"
                :class="{ 'animate-spin': generatingSubaccount }"
              >
                {{ generatingSubaccount ? "progress_activity" : "sync_lock" }}
              </span>
              {{ generatingSubaccount ? "Generating..." : "Generate Live Subaccount" }}
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-[0.4rem] rounded-[8px] bg-primary px-[1.4rem] py-[0.6rem] text-[1.3rem] font-[700] text-white transition-colors hover:bg-primary/90 cursor-pointer"
              @click="vfm.open('addBankAccountModal')"
            >
              <span class="material-symbols-outlined text-[1.6rem]">add</span>
              Add Bank Account
            </button>
          </div>
        </div>
        <div class="p-[1.6rem]">
          <div v-if="store.bankAccountsLoading" class="flex items-center justify-center py-[2rem] text-[#616161]">
            <span class="animate-spin material-symbols-outlined mr-[0.8rem] text-[2rem] text-primary">progress_activity</span>
            Loading bank accounts...
          </div>
          <div v-else-if="store.bankAccounts.length" class="space-y-[1rem]">
            <div
              v-for="account in store.bankAccounts"
              :key="account.id || account.accountNumber"
              class="grid grid-cols-1 sm:grid-cols-5 items-center gap-[1.2rem] rounded-[8px] border border-slate-100 p-[1.4rem]"
            >
              <div>
                <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Bank</p>
                <p class="mt-[0.4rem] font-[700] text-[#000]">{{ account.bankName || account.bankCode || "—" }}</p>
              </div>
              <div>
                <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Account Number</p>
                <p class="mt-[0.4rem] font-mono font-[700] text-[#000]">{{ account.accountNumber || "—" }}</p>
              </div>
              <div>
                <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Account Name</p>
                <p class="mt-[0.4rem] font-[600] text-[#000]">{{ account.accountName || "—" }}</p>
              </div>
              <div>
                <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-[#616161]">Live Subaccount</p>
                <p class="mt-[0.4rem] font-mono text-[1.2rem] font-[600] text-[#000]">
                  {{ account.paystackSubaccountCode || "Not generated" }}
                </p>
                <p v-if="account.monnifySubaccountCode" class="mt-[0.2rem] font-mono text-[1.1rem] text-[#616161]">
                  Monnify: {{ account.monnifySubaccountCode }}
                </p>
              </div>
              <div class="flex items-center justify-end sm:justify-start">
                <span
                  v-if="account.primary || account.isPrimary"
                  class="rounded-full bg-emerald-100 px-[1rem] py-[0.2rem] text-[1.2rem] font-[700] text-emerald-800"
                >
                  Primary
                </span>
                <span v-else class="text-[1.2rem] text-slate-400">Secondary</span>
              </div>
            </div>
          </div>
          <p v-else class="italic text-slate-400">No settlement bank accounts configured for this merchant.</p>
        </div>
      </div>

      <!-- ===== PAYMENT GATEWAYS CATALOGUE (Issue 004) ===== -->
      <div class="rounded-[8px] bg-white shadow-sm">
        <div class="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-[2rem] py-[1.4rem]">
          <div class="flex items-center gap-[1rem]">
            <span class="material-symbols-outlined text-primary">credit_card</span>
            <h2 class="text-[1.6rem] font-[700] text-[#000]">Payment Gateways Availability</h2>
          </div>
          <span class="text-[1.2rem] text-slate-500 italic">
            Platform credentials are checked in test mode.
          </span>
        </div>
        <div class="p-[1.6rem]">
          <div v-if="store.paymentGatewaysLoading" class="py-[2rem] text-center text-slate-500">
            <span class="animate-spin material-symbols-outlined mr-[0.8rem] text-[2rem] text-primary">progress_activity</span>
            Loading gateway availability...
          </div>
          <div v-else-if="store.paymentGateways.length" class="space-y-[1.2rem]">
            <div
              v-for="gw in store.paymentGateways"
              :key="gw.code || gw.gateway"
              class="rounded-[8px] border border-slate-100 p-[1.4rem] flex flex-col md:flex-row md:items-center justify-between gap-[1.2rem]"
            >
              <div>
                <div class="flex items-center gap-[0.8rem]">
                  <h3 class="font-[700] text-[1.5rem] text-slate-900">{{ gw.name || gw.gateway }}</h3>
                  <span
                    class="rounded-full px-[0.8rem] py-[0.2rem] text-[1.1rem] font-[700]"
                    :class="gw.available ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'"
                  >
                    {{ gw.available ? "Available" : "Unavailable" }}
                  </span>
                  <span
                    v-if="store.paymentGatewayDefault === gw.gateway"
                    class="rounded-full bg-blue-100 text-primary px-[0.8rem] py-[0.2rem] text-[1.1rem] font-[700]"
                  >
                    Default
                  </span>
                </div>
                <p v-if="gw.unavailableReason" class="mt-[0.4rem] text-[1.3rem] text-slate-700">
                  {{ gw.unavailableReason }}
                </p>
                <div v-if="!gw.available && gw.reasonCode" class="mt-[0.4rem] flex items-center gap-[0.6rem] text-[1.2rem] text-slate-500">
                  <span>Reason code:</span>
                  <code class="rounded bg-slate-100 px-[0.6rem] py-[0.2rem] font-mono text-[1.1rem] text-slate-700">
                    {{ gw.reasonCode }}
                  </code>
                </div>
              </div>

              <!-- Next step helper -->
              <div v-if="gw.nextStep || gw.nextStepHint" class="rounded-[6px] bg-slate-50 p-[1rem] max-w-[36rem] border border-slate-100 text-[1.2rem]">
                <p v-if="gw.nextStep" class="font-[600] text-slate-800">
                  Next step: {{ gw.nextStep }}
                </p>
                <p v-if="gw.nextStepHint" class="text-slate-500 mt-[0.2rem]">
                  {{ gw.nextStepHint }}
                </p>
              </div>
            </div>
          </div>
          <p v-else class="italic text-slate-400">No payment gateways available for this merchant.</p>
        </div>
      </div>

      <!-- ===== PLAN AND EFFECTIVE ACCESS (Issue 007) ===== -->
      <div class="rounded-[8px] bg-white shadow-sm">
        <div class="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-[2rem] py-[1.4rem]">
          <div class="flex items-center gap-[1rem]">
            <span class="material-symbols-outlined text-primary">workspace_premium</span>
            <h2 class="text-[1.6rem] font-[700] text-[#000]">Plan and Effective Access</h2>
          </div>
          <span class="text-[1.2rem] text-slate-500">
            Dashboard areas restrict dashboard requests only; API is governed by entitlements.
          </span>
        </div>

        <div class="p-[1.6rem]">
          <div v-if="store.billingAccessLoading" class="py-[2rem] text-center text-slate-500">
            <span class="animate-spin material-symbols-outlined mr-[0.8rem] text-[2rem] text-primary">progress_activity</span>
            Loading store plan and effective access...
          </div>
          <div v-else-if="store.billingAccess" class="space-y-[1.6rem]">
            <!-- Plan & Enforcement Status summary -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-[1.2rem] bg-slate-50 p-[1.4rem] rounded-[8px] border border-slate-100">
              <div>
                <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-slate-500">Assigned Plan</p>
                <p class="mt-[0.2rem] text-[1.6rem] font-[700] text-slate-900 uppercase">
                  {{ store.billingAccess.planCode || "No Plan" }}
                </p>
              </div>
              <div>
                <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-slate-500">Subscription Status</p>
                <p class="mt-[0.2rem] text-[1.5rem] font-[700] text-slate-800 capitalize">
                  {{ store.billingAccess.subscriptionStatus || "—" }}
                </p>
              </div>
              <div>
                <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-slate-500">Plan Rules Enforcement</p>
                <div class="mt-[0.2rem] flex items-center gap-[0.6rem]">
                  <span
                    class="rounded-full px-[0.8rem] py-[0.2rem] text-[1.2rem] font-[700]"
                    :class="store.billingAccess.enforcement?.applies ? 'bg-emerald-100 text-emerald-800' : 'bg-purple-100 text-purple-800'"
                  >
                    {{ store.billingAccess.enforcement?.applies ? "Enforced" : "Exempt / Off" }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Enforcement Cause Banner if not applied -->
            <div
              v-if="!store.billingAccess.enforcement?.applies"
              class="rounded-[8px] border border-purple-200 bg-purple-50 p-[1.2rem] text-[1.3rem] text-purple-900 flex items-center gap-[0.8rem]"
            >
              <span class="material-symbols-outlined text-purple-600">shield_person</span>
              <p>
                <strong>Plan rules do NOT apply to this store:</strong>
                {{ store.billingAccess.enforcement?.message || "Enforcement is disabled for this store." }}
                <code v-if="store.billingAccess.enforcement?.reason" class="ml-[0.4rem] rounded bg-purple-100 px-[0.6rem] py-[0.1rem] text-[1.1rem]">
                  {{ store.billingAccess.enforcement?.reason }}
                </code>
              </p>
            </div>

            <!-- Grouped Feature Access Breakdown -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-[1.6rem]">
              <!-- Features -->
              <div class="rounded-[8px] border border-slate-200 p-[1.4rem]">
                <h3 class="font-[700] text-[1.4rem] text-slate-900 border-b border-slate-100 pb-[0.8rem] mb-[1rem]">
                  Features
                </h3>
                <div v-if="(store.billingAccess.features || []).length" class="space-y-[0.8rem] text-[1.3rem]">
                  <div
                    v-for="feature in store.billingAccess.features"
                    :key="feature.code"
                    class="flex items-center justify-between text-slate-700"
                  >
                    <span>{{ feature.code.replace(/_/g, ' ') }}</span>
                    <span
                      class="rounded px-[0.6rem] py-[0.1rem] text-[1.1rem] font-[700]"
                      :class="feature.included ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'"
                    >
                      {{ feature.included ? "Included" : "Not included" }}
                    </span>
                  </div>
                </div>
                <p v-else class="text-slate-400 italic text-[1.2rem]">No feature rules specified.</p>
              </div>

              <!-- Limits -->
              <div class="rounded-[8px] border border-slate-200 p-[1.4rem]">
                <h3 class="font-[700] text-[1.4rem] text-slate-900 border-b border-slate-100 pb-[0.8rem] mb-[1rem]">
                  Limits
                </h3>
                <div v-if="(store.billingAccess.limits || []).length" class="space-y-[0.8rem] text-[1.3rem]">
                  <div
                    v-for="limit in store.billingAccess.limits"
                    :key="limit.code"
                    class="flex items-center justify-between text-slate-700"
                  >
                    <span>{{ limit.code.replace(/_/g, ' ') }}</span>
                    <span class="font-[700] text-slate-900">
                      {{ limit.limit === 0 ? "0 (left out)" : (limit.limit != null ? limit.limit : "No cap / Unlimited") }}
                    </span>
                  </div>
                </div>
                <p v-else class="text-slate-400 italic text-[1.2rem]">No limits specified (all unlimited).</p>
              </div>

              <!-- Dashboard Areas -->
              <div class="rounded-[8px] border border-slate-200 p-[1.4rem]">
                <h3 class="font-[700] text-[1.4rem] text-slate-900 border-b border-slate-100 pb-[0.8rem] mb-[1rem]">
                  Dashboard Areas
                </h3>
                <div v-if="(store.billingAccess.areas || []).length" class="space-y-[0.8rem] text-[1.3rem]">
                  <div
                    v-for="area in store.billingAccess.areas"
                    :key="area.code"
                    class="flex items-center justify-between text-slate-700"
                  >
                    <span>{{ area.code.replace(/_/g, ' ') }}</span>
                    <span
                      class="rounded px-[0.6rem] py-[0.1rem] text-[1.1rem] font-[700] uppercase"
                      :class="{
                        'bg-emerald-100 text-emerald-800': area.level === 'manage',
                        'bg-blue-100 text-blue-800': area.level === 'view',
                        'bg-rose-100 text-rose-800': area.level === 'none',
                      }"
                    >
                      {{ area.level || "manage" }}
                    </span>
                  </div>
                </div>
                <p v-else class="text-slate-400 italic text-[1.2rem]">All dashboard areas: manage.</p>
              </div>
            </div>
          </div>
          <p v-else class="italic text-slate-400">No plan access information available for this store.</p>
        </div>
      </div>

      <DashboardMerchantCapacityAddOns :tenant-id="route.params.tenantId" />

      <DashboardMerchantWhatsAppCredits :tenant-id="route.params.tenantId" />
      </template>

      <MerchantPerformanceTab
        v-else-if="activeTab === 'performance'"
        :tenant-id="tenantId"
      />

      <MerchantSubscriptionTab
        v-else-if="activeTab === 'subscription'"
        :tenant-id="tenantId"
        :plan-code="store.billingAccess?.planCode"
      />
    </template>

    <p v-else-if="!store.detailLoading">No merchant found.</p>

    <SendReminderModal
      :merchant="m"
      @sent="store.fetchMerchantDetail(route.params.tenantId)"
    />

    <ResetMerchantPasswordModal
      :merchant="m"
      @reset="store.fetchMerchantDetail(route.params.tenantId)"
    />

    <CompleteComplianceModal
      :tenant-id="route.params.tenantId"
      :merchant="m"
      @completed="store.fetchMerchantDetail(route.params.tenantId)"
    />

    <AddBankAccountModal
      :tenant-id="route.params.tenantId"
      :merchant="m"
      @added="store.fetchBankAccounts(route.params.tenantId)"
    />

    <UpdateBusinessProfileModal
      :tenant-id="route.params.tenantId"
      :merchant="m"
      @updated="store.fetchMerchantDetail(route.params.tenantId)"
    />

    <UpdateBusinessContactModal
      :tenant-id="route.params.tenantId"
      :merchant="m"
      @updated="store.fetchMerchantDetail(route.params.tenantId)"
    />

    <UpdateOwnerKycModal
      :tenant-id="route.params.tenantId"
      :merchant="m"
      @updated="store.fetchMerchantDetail(route.params.tenantId)"
    />

    <UpdateStoreSettingsModal
      :tenant-id="route.params.tenantId"
      :merchant="m"
      :store-settings="store.storeSettings"
      @updated="store.fetchStoreSettings(route.params.tenantId)"
    />

    <ConfirmModal />
  </div>
</template>
