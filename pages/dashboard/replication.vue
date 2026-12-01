<script setup>
import { logger } from "~/utils/helpers.js";
import { RESYNC_BATCH_SIZE } from "~/schemas/replication.schema.ts";

definePageMeta({
  layout: "dashboard",
  middleware: "auth-middleware",
  name: "dashboard-replication",
});

const replicationStore = useAdminReplicationStore();

const selected = ref([]);
const affected = computed(() => replicationStore.preview?.affected ?? []);
const allSelected = computed(() => affected.value.length > 0 && selected.value.length === affected.value.length);
const batchCount = computed(() => Math.ceil(selected.value.length / RESYNC_BATCH_SIZE));
const resultRows = computed(() => Object.entries(replicationStore.result?.sentByCollection ?? {}));
const busy = computed(() => replicationStore.previewing || replicationStore.resyncing);

function missingLabel(merchant) {
  return [merchant.tenantMissing ? "store" : null, merchant.ownerMissing ? "owner" : null].filter(Boolean).join(" and ");
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString() : "Unknown date";
}

function toggleAll() {
  selected.value = allSelected.value ? [] : affected.value.map((merchant) => merchant.tenantId);
}

// Every store is checked, and the ones missing their test copy are all ticked, so nobody has to know an id.
async function scan({ keepResult = false } = {}) {
  try {
    await replicationStore.previewMerchants({ tenantIds: [] }, { keepResult });
    selected.value = affected.value.map((merchant) => merchant.tenantId);
  } catch (err) {
    logger.error("Could not check which stores need a resend", err);
  }
}

async function send() {
  try {
    await replicationStore.resyncInBatches(selected.value);
  } catch (err) {
    logger.error("Sending to test mode failed", err);
  }
  // Check again so the page shows what is left, whether the run finished or stopped.
  await scan({ keepResult: true });
}

onMounted(scan);
</script>

<template>
  <div class="space-y-[1.6rem] text-[1.4rem] text-dashboard_text_color">
    <section class="flex flex-col gap-[1.2rem] rounded-[8px] bg-white p-[2rem] shadow-sm md:flex-row md:items-start md:justify-between">
      <div>
        <h1 class="text-[2rem] font-[700] text-[#000]">Test Mode Sync</h1>
        <p class="mt-[0.4rem] max-w-[70rem]">
          Test mode keeps its own copy of each store and its owner. When that copy was never made, every test mode screen for the store
          answers "Not Authorized". This page checks every store and lists the ones that are missing their copy. Choose which to send.
          They are sent {{ RESYNC_BATCH_SIZE }} at a time, and it is safe to run again.
        </p>
      </div>
      <BaseButton variant="outline" :loading="replicationStore.previewing" :disabled="busy" @click="scan()">Check again</BaseButton>
    </section>

    <section v-if="replicationStore.previewing && !replicationStore.preview" class="rounded-[8px] bg-white p-[2rem] shadow-sm">
      <p>Checking every store...</p>
    </section>

    <section v-if="replicationStore.preview" class="space-y-[1.2rem] rounded-[8px] bg-white p-[2rem] shadow-sm">
      <p>
        <span class="font-[700] text-[#000]">{{ replicationStore.preview.checked }}</span> stores checked,
        <span class="font-[700] text-[#000]">{{ replicationStore.preview.alreadyInTest }}</span> complete,
        <span class="font-[700]" :class="affected.length ? 'text-red-700' : 'text-emerald-700'">{{ affected.length }}</span> missing their test copy.
      </p>

      <template v-if="affected.length">
        <!-- TODO: replace with a checkbox component when one exists; none is in components/ yet. -->
        <label class="flex items-center gap-[0.8rem] font-[700] text-[#000]">
          <input type="checkbox" :checked="allSelected" :disabled="busy" @change="toggleAll">
          Select all
        </label>
        <ul class="divide-y divide-slate-100">
          <li v-for="merchant in affected" :key="merchant.tenantId" class="flex items-start gap-[1rem] py-[1.2rem]">
            <input v-model="selected" type="checkbox" :value="merchant.tenantId" :disabled="busy" class="mt-[0.4rem]">
            <div class="flex-1">
              <p class="font-[700] text-[#000]">{{ merchant.tenantName || "Unnamed store" }}</p>
              <p>{{ merchant.ownerName || "Unnamed owner" }} · {{ merchant.ownerEmail || "No email on file" }}</p>
              <p class="text-slate-500">Created {{ formatDate(merchant.createdAt) }} · {{ merchant.tenantId }}</p>
            </div>
            <span class="shrink-0 text-red-700">Missing: {{ missingLabel(merchant) }}</span>
          </li>
        </ul>
        <BaseButton :loading="replicationStore.resyncing" :disabled="!selected.length || busy" @click="send">
          Send {{ selected.length }} store(s) in {{ batchCount }} batch(es)
        </BaseButton>
        <p v-if="replicationStore.resyncing">Batch {{ replicationStore.batchesDone + 1 }} of {{ replicationStore.batchesTotal }}...</p>
      </template>
      <p v-else class="font-[700] text-emerald-700">Every store has its test copy. Nothing to send.</p>
    </section>

    <section v-if="replicationStore.result" class="rounded-[8px] bg-white p-[2rem] shadow-sm">
      <h2 class="text-[1.7rem] font-[700] text-[#000]">Last send</h2>
      <p class="mt-[0.4rem] font-[700]" :class="replicationStore.result.failed > 0 ? 'text-red-700' : 'text-emerald-700'">
        {{
          replicationStore.result.failed > 0
            ? `${replicationStore.result.failed} record(s) failed. The list above shows what is left.`
            : replicationStore.batchesDone < replicationStore.batchesTotal
              ? `Stopped after ${replicationStore.batchesDone} of ${replicationStore.batchesTotal} batches. The list above shows what is left.`
              : affected.length
                ? "Sent, but some stores are still missing their copy. Try again."
                : "Sent, and the check afterwards found nothing left."
        }}
      </p>
      <ul class="mt-[1rem] divide-y divide-slate-100">
        <li v-for="[collection, count] in resultRows" :key="collection" class="flex justify-between py-[0.8rem]">
          <span>{{ collection }}</span>
          <span class="font-[700] text-[#000]">{{ count }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>
