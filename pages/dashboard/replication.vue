<script setup>
import { logger } from "~/utils/helpers.js";
import { RESYNC_BATCH_SIZE, parseTenantIds, previewMerchantResyncSchema } from "~/schemas/replication.schema.ts";

definePageMeta({
  layout: "dashboard",
  middleware: "auth-middleware",
  name: "dashboard-replication",
});

const replicationStore = useAdminReplicationStore();

const scope = ref("named");
const tenantIdsText = ref("");
const namedTenantIds = computed(() => parseTenantIds(tenantIdsText.value));

const validation = computed(() => previewMerchantResyncSchema.safeParse({ tenantIds: namedTenantIds.value }));
const fieldError = computed(() => {
  if (scope.value !== "named" || !tenantIdsText.value.trim() || validation.value.success) return "";
  return validation.value.error.issues[0]?.message ?? "";
});
const canCheck = computed(() => scope.value === "all" || (namedTenantIds.value.length > 0 && validation.value.success));

const affected = computed(() => replicationStore.preview?.affected ?? []);
const batchCount = computed(() => Math.ceil(affected.value.length / RESYNC_BATCH_SIZE));
const resultRows = computed(() => Object.entries(replicationStore.result?.sentByCollection ?? {}));

// A dry run answers for one choice of stores, so changing the choice clears it.
watch([scope, tenantIdsText], () => replicationStore.clearOutcome());

async function dryRun() {
  if (!canCheck.value) return;
  try {
    await replicationStore.previewMerchants({ tenantIds: scope.value === "all" ? [] : namedTenantIds.value });
  } catch (err) {
    logger.error("Dry run failed", err);
  }
}

async function send() {
  try {
    await replicationStore.resyncInBatches(affected.value.map((merchant) => merchant.tenantId));
  } catch (err) {
    logger.error("Sending to test mode failed", err);
  }
}
</script>

<template>
  <div class="space-y-[1.6rem] text-[1.4rem] text-dashboard_text_color">
    <section class="rounded-[8px] bg-white p-[2rem] shadow-sm">
      <h1 class="text-[2rem] font-[700] text-[#000]">Test Mode Sync</h1>
      <p class="mt-[0.4rem] max-w-[70rem]">
        Test mode keeps its own copy of each store and its owner. When that copy was never made, every test mode screen for the store
        answers "Not Authorized". Run a dry run to see which stores are missing their copy, then send them. Stores are sent
        {{ RESYNC_BATCH_SIZE }} at a time. It is safe to run again.
      </p>
    </section>

    <section class="space-y-[1.6rem] rounded-[8px] bg-white p-[2rem] shadow-sm">
      <div class="flex gap-[1rem]">
        <BaseButton :variant="scope === 'named' ? 'primary' : 'outline'" @click="scope = 'named'">Named stores</BaseButton>
        <BaseButton :variant="scope === 'all' ? 'primary' : 'outline'" @click="scope = 'all'">All stores</BaseButton>
      </div>

      <BaseTextArea
        v-if="scope === 'named'"
        v-model="tenantIdsText"
        label="Store ids"
        placeholder="One store id per line, or separated by commas"
        hint="Up to 50 stores."
        :error="fieldError"
        :rows="5"
      />
      <p v-else>Every store will be checked. Only the ones missing their test copy are listed to send.</p>

      <BaseButton :loading="replicationStore.previewing" :disabled="!canCheck || replicationStore.resyncing" @click="dryRun">
        Dry run
      </BaseButton>
    </section>

    <section v-if="replicationStore.preview" class="space-y-[1.2rem] rounded-[8px] bg-white p-[2rem] shadow-sm">
      <h2 class="text-[1.7rem] font-[700] text-[#000]">Dry run</h2>
      <p>
        <span class="font-[700] text-[#000]">{{ replicationStore.preview.checked }}</span> checked,
        <span class="font-[700] text-[#000]">{{ replicationStore.preview.alreadyInTest }}</span> already complete,
        <span class="font-[700] text-[#000]">{{ affected.length }}</span> need repair.
      </p>

      <ul v-if="affected.length" class="divide-y divide-slate-100">
        <li v-for="merchant in affected" :key="merchant.tenantId" class="flex flex-col gap-[0.2rem] py-[1rem] md:flex-row md:items-center md:justify-between">
          <span>
            <span class="font-[700] text-[#000]">{{ merchant.tenantName || "Unnamed store" }}</span>
            <span class="ml-[0.8rem] text-slate-500">{{ merchant.tenantId }}</span>
          </span>
          <span class="text-red-700">
            Missing in test:
            {{ [merchant.tenantMissing ? "store" : null, merchant.ownerMissing ? "owner" : null].filter(Boolean).join(" and ") }}
          </span>
        </li>
      </ul>
      <p v-else class="font-[700] text-emerald-700">Nothing to send. Every store checked already has its test copy.</p>

      <BaseButton v-if="affected.length" :loading="replicationStore.resyncing" @click="send">
        Send {{ affected.length }} store(s) in {{ batchCount }} batch(es)
      </BaseButton>
      <p v-if="replicationStore.resyncing">Batch {{ replicationStore.batchesDone + 1 }} of {{ replicationStore.batchesTotal }}...</p>
    </section>

    <section v-if="replicationStore.result" class="rounded-[8px] bg-white p-[2rem] shadow-sm">
      <h2 class="text-[1.7rem] font-[700] text-[#000]">Result</h2>
      <p class="mt-[0.4rem] font-[700]" :class="replicationStore.result.failed > 0 ? 'text-red-700' : 'text-emerald-700'">
        {{
          replicationStore.result.failed > 0
            ? `${replicationStore.result.failed} record(s) failed. Run a dry run again to see what is left.`
            : replicationStore.batchesDone < replicationStore.batchesTotal
              ? `Stopped after ${replicationStore.batchesDone} of ${replicationStore.batchesTotal} batches. Run a dry run again to see what is left.`
              : "Every record reached test mode. Run a dry run again to confirm."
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
