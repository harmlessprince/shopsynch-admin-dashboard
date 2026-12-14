<script setup>
import { formatDate, formatToMoney } from "~/utils/helpers.js";

const props = defineProps({
  tenantId: {
    type: String,
    required: true,
  },
  planCode: {
    type: String,
    default: "",
  },
});

const PAGE_SIZE = 20;
const billingStore = useAdminBillingOperationsStore();

const history = ref([]);
const historyPage = ref(0);
const historyLoading = ref(false);
const hasMoreHistory = ref(false);

const snapshot = computed(() => billingStore.tenantSnapshot);
const subscription = computed(() => snapshot.value?.subscription || null);
const payments = computed(() => snapshot.value?.subscriptionPayments || []);

const statusBadgeClass = {
  ACTIVE: "bg-[#B5F9B4] text-[#3CA745]",
  TRIALING: "bg-[#D0E8FF] text-[#335C85]",
  PENDING_PAYMENT: "bg-[#D0E8FF] text-[#335C85]",
  RENEWAL_PENDING: "bg-[#D0E8FF] text-[#335C85]",
  GRACE: "bg-[#FFF0C2] text-[#8A5A00]",
  PAST_DUE: "bg-[#FFF0C2] text-[#8A5A00]",
  EXPIRED: "bg-[#FFBFBF] text-[#B42318]",
  SUSPENDED: "bg-[#FFBFBF] text-[#B42318]",
  CANCELLED: "bg-[#F3F4F6] text-[#6B7280]",
  EXEMPTED: "bg-[#F4E8FF] text-[#6D28D9]",
};

function labelize(value) {
  return String(value || "").replace(/_/g, " ");
}

function money(amount, currency) {
  const symbol = !currency || currency === "NGN" ? "₦" : `${currency} `;
  return formatToMoney(Number(amount || 0), symbol);
}

const summaryRows = computed(() => {
  const sub = subscription.value;
  if (!sub) return [];
  return [
    { label: "Started", value: sub.startDate },
    { label: "Trial ends", value: sub.trialEndDate },
    { label: "Current period start", value: sub.currentPeriodStartDate },
    { label: "Current period end", value: sub.currentPeriodEndDate },
    { label: "Grace period ends", value: sub.gracePeriodEndDate },
  ];
});

async function loadHistory(reset = false) {
  if (reset) {
    historyPage.value = 0;
    history.value = [];
  }
  historyLoading.value = true;
  const rows = await billingStore.fetchTenantAuditLogs(props.tenantId, {
    page: historyPage.value,
    size: PAGE_SIZE,
  });
  history.value = [...history.value, ...rows];
  hasMoreHistory.value = rows.length === PAGE_SIZE;
  historyLoading.value = false;
}

async function loadMoreHistory() {
  historyPage.value += 1;
  await loadHistory();
}

async function loadAll() {
  await Promise.all([billingStore.fetchTenantSnapshot(props.tenantId), loadHistory(true)]);
}

onMounted(loadAll);
watch(() => props.tenantId, loadAll);
</script>

<template>
  <div class="space-y-[1.6rem]">
    <!-- Current subscription -->
    <div class="rounded-[8px] bg-white shadow-sm">
      <div class="flex items-center gap-[1rem] border-b border-slate-100 bg-slate-50 px-[2rem] py-[1.4rem]">
        <span class="material-symbols-outlined text-primary">workspace_premium</span>
        <h2 class="text-[1.6rem] font-[700] text-[#000]">Current Subscription</h2>
      </div>
      <div class="p-[1.6rem]">
        <div v-if="billingStore.loadingSnapshot" class="py-[2rem] text-center text-slate-500">
          <span class="animate-spin material-symbols-outlined mr-[0.8rem] text-[2rem] text-primary">progress_activity</span>
          Loading subscription...
        </div>
        <p v-else-if="billingStore.snapshotNotFound" class="italic text-slate-400">
          This merchant has no subscription record.
        </p>
        <p v-else-if="billingStore.snapshotError" class="text-red-700">{{ billingStore.snapshotError }}</p>
        <p v-else-if="!subscription" class="italic text-slate-400">This merchant has no subscription record.</p>
        <div v-else class="space-y-[1.6rem]">
          <div class="grid grid-cols-1 gap-[1.2rem] rounded-[8px] border border-slate-100 bg-slate-50 p-[1.4rem] sm:grid-cols-4">
            <div>
              <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-slate-500">Status</p>
              <span
                class="mt-[0.4rem] inline-flex rounded-full px-[1rem] py-[0.2rem] text-[1.2rem] font-[700]"
                :class="statusBadgeClass[subscription.status] || 'bg-[#F3F4F6] text-[#6B7280]'"
              >
                {{ labelize(subscription.status) }}
              </span>
            </div>
            <div>
              <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-slate-500">Plan</p>
              <p class="mt-[0.2rem] text-[1.6rem] font-[700] uppercase text-slate-900">{{ planCode || "—" }}</p>
            </div>
            <div>
              <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-slate-500">Renewal</p>
              <p class="mt-[0.2rem] text-[1.4rem] font-[600] text-slate-900">
                {{ labelize(subscription.renewalMode) || "—" }}
                <span class="font-normal text-slate-500">
                  · auto-renew {{ subscription.autoRenewEnabled ? "on" : "off" }}
                </span>
              </p>
            </div>
            <div>
              <p class="text-[1.1rem] font-[600] uppercase tracking-wider text-slate-500">Billing period</p>
              <p class="mt-[0.2rem] text-[1.4rem] font-[600] text-slate-900">
                {{ subscription.billingPeriodDays ? `${subscription.billingPeriodDays} days` : "—" }}
              </p>
            </div>
          </div>

          <dl class="grid grid-cols-1 gap-x-[2rem] gap-y-[0.8rem] text-[1.3rem] sm:grid-cols-2">
            <div v-for="row in summaryRows" :key="row.label" class="flex justify-between border-b border-slate-100 py-[0.6rem]">
              <dt class="text-slate-500">{{ row.label }}</dt>
              <dd class="font-[600] text-slate-900">{{ row.value ? formatDate(row.value) : "—" }}</dd>
            </div>
          </dl>

          <p v-if="subscription.expiryReason" class="text-[1.3rem] text-slate-600">
            <strong>Expiry reason:</strong> {{ subscription.expiryReason }}
          </p>
          <p v-if="subscription.exemptReason" class="text-[1.3rem] text-slate-600">
            <strong>Exempt reason:</strong> {{ subscription.exemptReason }}
          </p>
        </div>
      </div>
    </div>

    <!-- Payments -->
    <div class="rounded-[8px] bg-white shadow-sm">
      <div class="flex items-center gap-[1rem] border-b border-slate-100 bg-slate-50 px-[2rem] py-[1.4rem]">
        <span class="material-symbols-outlined text-primary">payments</span>
        <h2 class="text-[1.6rem] font-[700] text-[#000]">Subscription Payments</h2>
      </div>
      <div class="overflow-x-auto p-[1.6rem]">
        <p v-if="!payments.length" class="italic text-slate-400">No subscription payments yet.</p>
        <table v-else class="w-full text-left text-[1.3rem]">
          <thead>
            <tr class="border-b border-slate-200 text-[1.1rem] uppercase tracking-wider text-slate-500">
              <th class="py-[0.8rem] pr-[1.2rem]">Paid</th>
              <th class="py-[0.8rem] pr-[1.2rem]">Amount</th>
              <th class="py-[0.8rem] pr-[1.2rem]">Provider</th>
              <th class="py-[0.8rem] pr-[1.2rem]">Source</th>
              <th class="py-[0.8rem]">Reference</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="payment in payments" :key="payment.id" class="border-b border-slate-100">
              <td class="py-[0.8rem] pr-[1.2rem]">{{ payment.paidAt ? formatDate(payment.paidAt) : "—" }}</td>
              <td class="py-[0.8rem] pr-[1.2rem] font-[600]">{{ money(payment.amount, payment.currency) }}</td>
              <td class="py-[0.8rem] pr-[1.2rem]">{{ payment.provider || "—" }}</td>
              <td class="py-[0.8rem] pr-[1.2rem]">{{ labelize(payment.paymentSource) || "—" }}</td>
              <td class="py-[0.8rem] font-mono text-[1.2rem]">{{ payment.providerReference || "—" }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- History -->
    <div class="rounded-[8px] bg-white shadow-sm">
      <div class="flex items-center gap-[1rem] border-b border-slate-100 bg-slate-50 px-[2rem] py-[1.4rem]">
        <span class="material-symbols-outlined text-primary">history</span>
        <h2 class="text-[1.6rem] font-[700] text-[#000]">Subscription History</h2>
      </div>
      <div class="p-[1.6rem]">
        <p v-if="!history.length && !historyLoading" class="italic text-slate-400">No billing events recorded.</p>
        <ul v-else class="divide-y divide-slate-100">
          <li v-for="event in history" :key="event.id" class="flex flex-col gap-[0.4rem] py-[1.2rem] sm:flex-row sm:items-start sm:justify-between">
            <div class="text-[1.3rem]">
              <p class="font-[700] text-slate-900">
                {{ labelize(event.action) }}
                <span class="font-normal text-slate-500">· {{ labelize(event.entityType) }}</span>
              </p>
              <p v-if="event.previousValue || event.newValue" class="text-slate-600">
                <span class="font-mono">{{ event.previousValue || "—" }}</span>
                →
                <span class="font-mono">{{ event.newValue || "—" }}</span>
              </p>
              <p v-if="event.reason" class="text-slate-500">{{ event.reason }}</p>
            </div>
            <div class="shrink-0 text-[1.2rem] text-slate-500 sm:text-right">
              <p>{{ event.timestamp ? formatDate(event.timestamp) : "—" }}</p>
              <p>{{ labelize(event.actorType) }} · {{ labelize(event.source) }}</p>
            </div>
          </li>
        </ul>
        <div v-if="historyLoading" class="py-[1.2rem] text-center text-slate-500">Loading...</div>
        <button
          v-else-if="hasMoreHistory"
          type="button"
          class="mt-[1.2rem] cursor-pointer font-[700] text-primary"
          @click="loadMoreHistory"
        >
          Load more
        </button>
      </div>
    </div>
  </div>
</template>
