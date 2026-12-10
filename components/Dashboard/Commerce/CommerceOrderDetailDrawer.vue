<script setup>
import { computed, watch } from "vue";
import Drawer from "~/components/Drawer.vue";
import Spinner from "~/components/Spinner.vue";
import { useCommerceStore } from "~/stores/commerce.store.js";
import { formatDateTime, logger } from "~/utils/helpers.js";
import {
  formatCommerceMoney,
  getChannelBadgeMeta,
  getOrderStatusBadgeClass,
  getPaymentStatusBadgeClass,
} from "~/components/Dashboard/Commerce/commerceFormatters.js";

const props = defineProps({
  open: {
    type: Boolean,
    default: false,
  },
  orderId: {
    type: String,
    default: "",
  },
});

const emit = defineEmits(["update:open"]);

const commerceStore = useCommerceStore();

const detail = computed(() => {
  const current = commerceStore.orderDetail;
  if (!current || !props.orderId) return null;
  return String(current.id || "") === String(props.orderId) ? current : null;
});
const loading = computed(() => commerceStore.orderDetailLoading);
const error = computed(() => commerceStore.orderDetailError);

const orderCurrency = computed(() => detail.value?.currency || "NGN");

const channelMeta = computed(() =>
  getChannelBadgeMeta(detail.value?.channel || detail.value?.source),
);

const customerName = computed(() => {
  const d = detail.value;
  if (!d) return "—";
  const customer = d.customer || {};
  const contact = d.contactInformation || {};
  const fullName = [customer.firstName, customer.lastName].filter(Boolean).join(" ").trim();
  return (
    customer.name ||
    fullName ||
    contact.name ||
    contact.fullName ||
    [contact.firstName, contact.lastName].filter(Boolean).join(" ").trim() ||
    "—"
  );
});

const customerEmail = computed(() => {
  const d = detail.value;
  if (!d) return "—";
  return d.contactInformation?.email || d.customer?.email || "—";
});

const customerPhone = computed(() => {
  const d = detail.value;
  if (!d) return "—";
  return (
    d.contactInformation?.phoneNumber ||
    d.contactInformation?.phone ||
    d.customer?.phoneNumber ||
    d.customer?.phone ||
    "—"
  );
});

const subtotalAmount = computed(() => {
  const d = detail.value;
  if (!d) return 0;
  return d.subtotal ?? d.subTotal ?? d.itemsTotal ?? d.totalPrice ?? 0;
});

const discountAmount = computed(() => {
  const d = detail.value;
  if (!d) return 0;
  return d.discountAmount ?? d.discount ?? 0;
});

const shippingAmount = computed(() => {
  const d = detail.value;
  if (!d) return 0;
  return d.shippingFee ?? d.deliveryFee ?? d.shippingCost ?? 0;
});

const taxAmount = computed(() => {
  const d = detail.value;
  if (!d) return 0;
  return d.taxAmount ?? d.tax ?? 0;
});

const balanceDueAmount = computed(() => {
  const d = detail.value;
  if (!d) return 0;
  if (d.balanceDue !== null && d.balanceDue !== undefined) {
    return Number(d.balanceDue);
  }
  const total = Number(d.totalPrice ?? 0);
  const paid = Number(d.amountPaid ?? 0);
  return Math.max(0, total - paid);
});

const orderLines = computed(() =>
  Array.isArray(detail.value?.orderLines) ? detail.value.orderLines : [],
);

const paymentAttempts = computed(() =>
  Array.isArray(detail.value?.paymentAttempts) ? detail.value.paymentAttempts : [],
);

const fulfilmentTimeline = computed(() =>
  Array.isArray(detail.value?.fulfilmentTimeline) ? detail.value.fulfilmentTimeline : [],
);

function formatStatusLabel(value) {
  if (!value) return "—";
  return String(value)
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getLineItemName(line) {
  return line?.product?.name || line?.externalItemName || line?.productName || "Unnamed Item";
}

function getLineTotal(line) {
  if (line?.totalPrice !== null && line?.totalPrice !== undefined) {
    return line.totalPrice;
  }
  return Number(line?.price || 0) * Number(line?.quantity || 0);
}

function closeDrawer() {
  emit("update:open", false);
}

async function loadOrderDetail() {
  if (!props.orderId) return;
  try {
    await commerceStore.fetchOrderDetail(props.orderId);
  } catch (err) {
    logger.error("Order detail drawer failed to load order", err);
  }
}

watch(
  [() => props.open, () => props.orderId],
  ([isOpen, nextOrderId]) => {
    if (isOpen && nextOrderId) {
      loadOrderDetail();
    }
  },
  { immediate: true },
);
</script>

<template>
  <Drawer
    :open="open"
    side="right"
    width-class="w-full max-w-[68rem]"
    content-class="p-0"
    @update:open="emit('update:open', $event)"
  >
    <div v-if="open" class="flex flex-col h-full bg-[#FAFBFD] text-slate-800 text-[1.4rem]">
      <!-- Sticky Header -->
      <header class="sticky top-0 z-10 px-[2.4rem] py-[1.8rem] bg-white border-b border-slate-200 flex items-start justify-between gap-[1.6rem]">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-[1rem] flex-wrap">
            <h2 class="text-[1.9rem] font-[700] text-slate-900 truncate">
              {{ detail?.orderNumber ? `Order #${detail.orderNumber}` : "Order Details" }}
            </h2>
            <span
              v-if="detail?.status"
              class="inline-flex items-center px-[1rem] py-[0.3rem] rounded-full text-[1.2rem] font-[600]"
              :class="getOrderStatusBadgeClass(detail.status)"
            >
              {{ formatStatusLabel(detail.status) }}
            </span>
            <span
              v-if="detail?.paymentStatus"
              class="inline-flex items-center px-[1rem] py-[0.3rem] rounded-full text-[1.2rem] font-[600]"
              :class="getPaymentStatusBadgeClass(detail.paymentStatus)"
            >
              {{ formatStatusLabel(detail.paymentStatus) }}
            </span>
          </div>
          <div class="mt-[0.6rem] flex items-center gap-[1.2rem] flex-wrap text-[1.3rem] text-slate-500">
            <span v-if="detail?.orderDate || detail?.createdAt" class="inline-flex items-center gap-[0.4rem]">
              <span class="material-symbols-outlined text-[1.6rem]">schedule</span>
              {{ formatDateTime(detail.orderDate || detail.createdAt) }}
            </span>
            <span
              v-if="detail?.channel || detail?.source"
              class="inline-flex items-center gap-[0.4rem] px-[0.8rem] py-[0.2rem] rounded-full text-[1.2rem] font-[500]"
              :class="channelMeta.badgeClass"
            >
              <span class="material-symbols-outlined text-[1.4rem]">{{ channelMeta.icon }}</span>
              {{ channelMeta.label }}
            </span>
          </div>
        </div>

        <button
          type="button"
          class="p-[0.6rem] rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          aria-label="Close order detail drawer"
          @click="closeDrawer"
        >
          <span class="material-symbols-outlined text-[2.2rem]">close</span>
        </button>
      </header>

      <!-- Scrollable Body -->
      <div class="flex-1 overflow-y-auto p-[2.4rem] space-y-[2rem]">
        <!-- Loading State -->
        <div
          v-if="loading"
          class="flex flex-col items-center justify-center py-[6rem] gap-[1.2rem] text-slate-500"
        >
          <Spinner width="56px" height="56px" />
          <p class="text-[1.4rem]">Loading order details...</p>
        </div>

        <!-- Error State -->
        <div
          v-else-if="error"
          class="bg-rose-50 border border-rose-200 rounded-xl p-[2rem] flex flex-col items-center text-center gap-[1.2rem]"
        >
          <span class="material-symbols-outlined text-[3.2rem] text-rose-600">error_outline</span>
          <div>
            <p class="font-[600] text-rose-900 text-[1.5rem]">Failed to load order details</p>
            <p class="text-rose-700 text-[1.3rem] mt-[0.4rem]">{{ error }}</p>
          </div>
          <button
            type="button"
            class="px-[1.6rem] py-[0.8rem] rounded-lg bg-rose-600 text-white text-[1.3rem] font-[600] hover:bg-rose-700 transition-colors cursor-pointer"
            @click="loadOrderDetail"
          >
            Retry
          </button>
        </div>

        <!-- Empty Fallback -->
        <div
          v-else-if="!detail"
          class="bg-white border border-slate-200 rounded-xl p-[3rem] text-center text-slate-500"
        >
          No order details available.
        </div>

        <!-- Loaded Content -->
        <template v-else>
          <!-- Store & Customer Card -->
          <section class="grid grid-cols-1 sm:grid-cols-2 gap-[1.6rem]">
            <!-- Store Info -->
            <div class="bg-white rounded-xl border border-slate-200 p-[1.6rem] flex flex-col justify-between gap-[1.2rem]">
              <div>
                <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-slate-400">
                  Merchant / Store
                </p>
                <p class="mt-[0.6rem] text-[1.6rem] font-[700] text-slate-900 break-words">
                  {{ detail.storeName || "Unknown Store" }}
                </p>
                <p v-if="detail.storeSlug" class="text-[1.3rem] text-slate-500 mt-[0.2rem]">
                  {{ detail.storeSlug }}
                </p>
                <p v-if="detail.tenantId" class="text-[1.2rem] text-slate-400 mt-[0.4rem] font-mono break-all">
                  ID: {{ detail.tenantId }}
                </p>
              </div>
              <div v-if="detail.tenantId">
                <NuxtLink
                  :to="`/dashboard/merchants/${encodeURIComponent(detail.tenantId)}`"
                  class="inline-flex items-center gap-[0.6rem] text-[1.3rem] font-[600] text-primary hover:underline"
                  @click="closeDrawer"
                >
                  <span>View Merchant Profile</span>
                  <span class="material-symbols-outlined text-[1.6rem]">open_in_new</span>
                </NuxtLink>
              </div>
            </div>

            <!-- Customer Info -->
            <div class="bg-white rounded-xl border border-slate-200 p-[1.6rem]">
              <p class="text-[1.2rem] font-[600] uppercase tracking-wider text-slate-400">
                Customer
              </p>
              <p class="mt-[0.6rem] text-[1.6rem] font-[700] text-slate-900 break-words">
                {{ customerName }}
              </p>
              <div class="mt-[0.8rem] space-y-[0.4rem] text-[1.3rem] text-slate-600">
                <p class="flex items-center gap-[0.6rem] break-all">
                  <span class="material-symbols-outlined text-[1.6rem] text-slate-400 shrink-0">mail</span>
                  <span>{{ customerEmail }}</span>
                </p>
                <p class="flex items-center gap-[0.6rem] break-all">
                  <span class="material-symbols-outlined text-[1.6rem] text-slate-400 shrink-0">call</span>
                  <span>{{ customerPhone }}</span>
                </p>
              </div>
            </div>
          </section>

          <!-- Totals Summary -->
          <section class="bg-white rounded-xl border border-slate-200 p-[1.8rem]">
            <div class="flex items-center justify-between mb-[1.2rem]">
              <h3 class="text-[1.5rem] font-[700] text-slate-900">Totals Summary</h3>
              <span class="text-[1.2rem] font-[600] px-[0.8rem] py-[0.2rem] rounded-md bg-slate-100 text-slate-600">
                {{ orderCurrency }}
              </span>
            </div>

            <div class="space-y-[0.8rem] text-[1.4rem]">
              <div class="flex items-center justify-between text-slate-600">
                <span>Subtotal</span>
                <span class="font-medium text-slate-800">
                  {{ formatCommerceMoney(subtotalAmount, orderCurrency) }}
                </span>
              </div>
              <div class="flex items-center justify-between text-slate-600">
                <span>Discount</span>
                <span class="font-medium text-slate-800">
                  {{ Number(discountAmount) > 0 ? `-${formatCommerceMoney(discountAmount, orderCurrency)}` : formatCommerceMoney(0, orderCurrency) }}
                </span>
              </div>
              <div class="flex items-center justify-between text-slate-600">
                <span>Shipping</span>
                <span class="font-medium text-slate-800">
                  {{ formatCommerceMoney(shippingAmount, orderCurrency) }}
                </span>
              </div>
              <div class="flex items-center justify-between text-slate-600">
                <span>Tax</span>
                <span class="font-medium text-slate-800">
                  {{ formatCommerceMoney(taxAmount, orderCurrency) }}
                </span>
              </div>

              <div class="border-t border-slate-200 pt-[1rem] mt-[1rem] space-y-[0.6rem]">
                <div class="flex items-center justify-between text-[1.5rem] font-[700] text-slate-900">
                  <span>Order Total</span>
                  <span>{{ formatCommerceMoney(detail.totalPrice, orderCurrency) }}</span>
                </div>
                <div class="flex items-center justify-between text-[1.4rem] font-[600] text-emerald-700">
                  <span>Amount Paid</span>
                  <span>{{ formatCommerceMoney(detail.amountPaid, orderCurrency) }}</span>
                </div>
                <div
                  class="flex items-center justify-between text-[1.4rem] font-[600]"
                  :class="balanceDueAmount > 0 ? 'text-amber-700' : 'text-slate-600'"
                >
                  <span>Balance Due</span>
                  <span>{{ formatCommerceMoney(balanceDueAmount, orderCurrency) }}</span>
                </div>
              </div>
            </div>
          </section>

          <!-- Line Items Table -->
          <section class="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div class="px-[1.8rem] py-[1.4rem] border-b border-slate-200 flex items-center justify-between">
              <h3 class="text-[1.5rem] font-[700] text-slate-900">
                Line Items
              </h3>
              <span class="text-[1.2rem] font-[600] text-slate-500">
                {{ orderLines.length }} {{ orderLines.length === 1 ? "item" : "items" }}
              </span>
            </div>

            <div v-if="orderLines.length === 0" class="p-[2rem] text-center text-slate-500 text-[1.3rem]">
              No line items recorded for this order.
            </div>
            <div v-else class="overflow-x-auto">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="bg-slate-50 border-b border-slate-200 text-[1.2rem] font-[600] text-slate-500 uppercase">
                    <th class="px-[1.6rem] py-[1rem]">Item</th>
                    <th class="px-[1.2rem] py-[1rem] text-right">Qty</th>
                    <th class="px-[1.2rem] py-[1rem] text-right">Unit Price</th>
                    <th class="px-[1.6rem] py-[1rem] text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 text-[1.35rem]">
                  <tr v-for="(line, idx) in orderLines" :key="line.id || idx">
                    <td class="px-[1.6rem] py-[1.2rem]">
                      <p class="font-[600] text-slate-900">{{ getLineItemName(line) }}</p>
                      <p v-if="line.selectedUnitLabel" class="text-[1.2rem] text-slate-500 mt-[0.2rem]">
                        Unit: {{ line.selectedUnitLabel }}
                      </p>
                    </td>
                    <td class="px-[1.2rem] py-[1.2rem] text-right text-slate-700 font-medium">
                      {{ line.quantity ?? 0 }}
                    </td>
                    <td class="px-[1.2rem] py-[1.2rem] text-right text-slate-700">
                      {{ formatCommerceMoney(line.price, orderCurrency) }}
                    </td>
                    <td class="px-[1.6rem] py-[1.2rem] text-right font-[600] text-slate-900">
                      {{ formatCommerceMoney(getLineTotal(line), orderCurrency) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <!-- Payment Attempts & Gateway Details -->
          <section class="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div class="px-[1.8rem] py-[1.4rem] border-b border-slate-200 flex items-center justify-between">
              <h3 class="text-[1.5rem] font-[700] text-slate-900">
                Payment Attempts &amp; Gateway Details
              </h3>
              <span class="text-[1.2rem] font-[600] text-slate-500">
                {{ paymentAttempts.length }} {{ paymentAttempts.length === 1 ? "attempt" : "attempts" }}
              </span>
            </div>

            <div v-if="paymentAttempts.length === 0" class="p-[2rem] text-center text-slate-500 text-[1.3rem]">
              No payment attempts recorded for this order.
            </div>
            <div v-else class="divide-y divide-slate-100">
              <div
                v-for="(attempt, idx) in paymentAttempts"
                :key="attempt.id || attempt.reference || idx"
                class="p-[1.6rem] space-y-[0.8rem]"
              >
                <div class="flex items-start justify-between gap-[1.2rem] flex-wrap">
                  <div class="flex items-center gap-[0.8rem] flex-wrap">
                    <span class="font-[700] text-slate-900 text-[1.45rem]">
                      {{ formatStatusLabel(attempt.gateway) }}
                    </span>
                    <span
                      v-if="attempt.paymentMethod"
                      class="text-[1.2rem] px-[0.8rem] py-[0.2rem] rounded-md bg-slate-100 text-slate-600"
                    >
                      {{ formatStatusLabel(attempt.paymentMethod) }}
                    </span>
                    <span
                      v-if="attempt.isManualPayment"
                      class="text-[1.2rem] px-[0.8rem] py-[0.2rem] rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-[500]"
                    >
                      Manual Payment
                    </span>
                  </div>

                  <div class="flex items-center gap-[0.8rem]">
                    <span class="font-[700] text-slate-900 text-[1.45rem]">
                      {{ formatCommerceMoney(attempt.amount, attempt.currency || orderCurrency) }}
                    </span>
                    <span
                      class="inline-flex items-center px-[0.8rem] py-[0.2rem] rounded-full text-[1.2rem] font-[600]"
                      :class="getPaymentStatusBadgeClass(attempt.status)"
                    >
                      {{ formatStatusLabel(attempt.status) }}
                    </span>
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-[1.6rem] gap-y-[0.4rem] text-[1.25rem] text-slate-600">
                  <p v-if="attempt.reference" class="break-all">
                    <span class="text-slate-400">Reference:</span>
                    <span class="ml-[0.4rem] font-mono text-slate-800">{{ attempt.reference }}</span>
                  </p>
                  <p v-if="attempt.paymentGatewayTransactionId" class="break-all">
                    <span class="text-slate-400">Transaction ID:</span>
                    <span class="ml-[0.4rem] font-mono text-slate-800">{{ attempt.paymentGatewayTransactionId }}</span>
                  </p>
                  <p v-if="attempt.paidAt">
                    <span class="text-slate-400">Paid At:</span>
                    <span class="ml-[0.4rem] text-slate-800">{{ formatDateTime(attempt.paidAt) }}</span>
                  </p>
                  <p v-if="attempt.createdAt">
                    <span class="text-slate-400">Created At:</span>
                    <span class="ml-[0.4rem] text-slate-800">{{ formatDateTime(attempt.createdAt) }}</span>
                  </p>
                </div>

                <div
                  v-if="attempt.gatewayResponse"
                  class="text-[1.25rem] bg-slate-50 border border-slate-200 rounded-lg px-[1.2rem] py-[0.8rem] text-slate-700 break-words"
                >
                  <span class="font-[600] text-slate-500">Gateway Response:</span>
                  {{ attempt.gatewayResponse }}
                </div>
              </div>
            </div>
          </section>

          <!-- Fulfilment Status Timeline -->
          <section class="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div class="px-[1.8rem] py-[1.4rem] border-b border-slate-200 flex items-center justify-between">
              <h3 class="text-[1.5rem] font-[700] text-slate-900">
                Fulfilment Status Timeline
              </h3>
              <span
                v-if="detail.fulfillmentStatus"
                class="text-[1.2rem] font-[600] px-[0.8rem] py-[0.2rem] rounded-full"
                :class="getOrderStatusBadgeClass(detail.fulfillmentStatus)"
              >
                {{ formatStatusLabel(detail.fulfillmentStatus) }}
              </span>
            </div>

            <div v-if="fulfilmentTimeline.length === 0" class="p-[2rem] text-center text-slate-500 text-[1.3rem]">
              No fulfilment status transitions recorded yet.
            </div>
            <div v-else class="p-[1.8rem]">
              <ol class="relative border-l-2 border-slate-200 ml-[0.8rem] space-y-[1.8rem]">
                <li
                  v-for="(entry, idx) in fulfilmentTimeline"
                  :key="entry.id || idx"
                  class="pl-[2rem] relative"
                >
                  <span
                    class="absolute -left-[0.7rem] top-[0.4rem] w-[1.2rem] h-[1.2rem] rounded-full bg-primary border-2 border-white ring-2 ring-primary/20"
                  />
                  <div class="flex items-center justify-between gap-[1rem] flex-wrap">
                    <div class="flex items-center gap-[0.6rem] flex-wrap">
                      <template v-if="entry.previousStatus">
                        <span
                          class="inline-flex items-center px-[0.8rem] py-[0.2rem] rounded-full text-[1.2rem] font-[600]"
                          :class="getOrderStatusBadgeClass(entry.previousStatus)"
                        >
                          {{ formatStatusLabel(entry.previousStatus) }}
                        </span>
                        <span class="material-symbols-outlined text-[1.6rem] text-slate-400">arrow_forward</span>
                      </template>
                      <span
                        class="inline-flex items-center px-[0.8rem] py-[0.2rem] rounded-full text-[1.2rem] font-[600]"
                        :class="getOrderStatusBadgeClass(entry.newStatus)"
                      >
                        {{ formatStatusLabel(entry.newStatus) }}
                      </span>
                      <span
                        v-if="entry.actorType"
                        class="text-[1.15rem] px-[0.7rem] py-[0.15rem] rounded-md bg-slate-100 text-slate-600 font-[500]"
                      >
                        {{ formatStatusLabel(entry.actorType) }}
                      </span>
                    </div>
                    <span v-if="entry.createdAt" class="text-[1.2rem] text-slate-400">
                      {{ formatDateTime(entry.createdAt) }}
                    </span>
                  </div>
                  <p v-if="entry.reason" class="mt-[0.5rem] text-[1.3rem] text-slate-600">
                    {{ entry.reason }}
                  </p>
                </li>
              </ol>
            </div>
          </section>
        </template>
      </div>
    </div>
  </Drawer>
</template>
