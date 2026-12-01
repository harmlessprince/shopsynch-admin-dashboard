<script setup>
import { logger } from "~/utils/helpers.js";
import { parseTenantIds, resyncMerchantsSchema } from "~/schemas/replication.schema.ts";

definePageMeta({
  layout: "dashboard",
  middleware: "auth-middleware",
  name: "dashboard-replication",
});

const replicationStore = useAdminReplicationStore();

const tenantIdsText = ref("");
const tenantIds = computed(() => parseTenantIds(tenantIdsText.value));
const validation = computed(() => resyncMerchantsSchema.safeParse({ tenantIds: tenantIds.value }));
const fieldError = computed(() => {
  if (!tenantIdsText.value.trim() || validation.value.success) return "";
  return validation.value.error.issues[0]?.message ?? "";
});

const resultRows = computed(() => Object.entries(replicationStore.result?.sentByCollection ?? {}));

async function resync() {
  if (!validation.value.success) return;
  try {
    await replicationStore.resyncMerchants({ tenantIds: tenantIds.value });
  } catch (err) {
    logger.error("Failed to resync stores to test mode", err);
  }
}
</script>

<template>
  <div class="space-y-[1.6rem] text-[1.4rem] text-dashboard_text_color">
    <section class="rounded-[8px] bg-white p-[2rem] shadow-sm">
      <h1 class="text-[2rem] font-[700] text-[#000]">Test Mode Sync</h1>
      <p class="mt-[0.4rem] max-w-[70rem]">
        Test mode keeps its own copy of each store and its users. When that copy was never made, every test mode screen for the store
        answers "Not Authorized". Send the store again to repair it. It is safe to run again, and only the stores you name are sent.
      </p>
    </section>

    <section class="space-y-[1.6rem] rounded-[8px] bg-white p-[2rem] shadow-sm">
      <BaseTextArea
        v-model="tenantIdsText"
        label="Store ids"
        placeholder="One store id per line, or separated by commas"
        hint="Up to 50 stores at a time."
        :error="fieldError"
        :rows="5"
      />
      <BaseButton :loading="replicationStore.resyncing" :disabled="!validation.success" @click="resync">
        Send to test mode
      </BaseButton>
    </section>

    <section v-if="replicationStore.result" class="rounded-[8px] bg-white p-[2rem] shadow-sm">
      <h2 class="text-[1.7rem] font-[700] text-[#000]">Result</h2>
      <p
        class="mt-[0.4rem] font-[700]"
        :class="replicationStore.result.failed > 0 ? 'text-red-700' : 'text-emerald-700'"
      >
        {{ replicationStore.result.failed > 0 ? `${replicationStore.result.failed} record(s) failed. Run it again.` : "Every record reached test mode." }}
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
