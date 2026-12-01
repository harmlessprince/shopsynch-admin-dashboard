<script setup>
import { useAdminLifecycleStore } from "~/stores/adminLifecycle.store.js";
import { logger } from "~/utils/helpers.js";

// The overview, so the panel can say what a run would do right now.
const props = defineProps({
  overview: { type: Object, default: null },
});
const emit = defineEmits(["finished"]);

const lifecycleStore = useAdminLifecycleStore();

const lastResult = ref(null);
// Sending for real overrides the dry-run switch, so it needs a second click.
const confirmingSend = ref(false);

const isDryRun = computed(() => props.overview?.dryRun !== false);

async function run(forceSend) {
  lastResult.value = null;
  confirmingSend.value = false;
  try {
    lastResult.value = await lifecycleStore.triggerRun({ forceSend });
    emit("finished");
  } catch (err) {
    logger.error("Failed to run the lifecycle messaging job", err);
  }
}
</script>

<template>
  <div class="rounded-[8px] border border-slate-200 p-[1.6rem] space-y-[1.2rem]">
    <div>
      <p class="text-[1.5rem] font-[800] text-slate-900">Run the weekly job now</p>
      <p class="text-[1.3rem] text-slate-600">
        It normally runs on Monday at 9am Lagos time. Running it again for the same week never emails a store twice.
        <template v-if="isDryRun">
          Dry run is on, so this only records what would be sent and raises no outreach flags.
        </template>
        <template v-else>
          Dry run is off, so this sends real emails and raises outreach flags.
        </template>
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-[1rem]">
      <BaseButton :loading="lifecycleStore.runLoading" @click="run(false)">
        {{ isDryRun ? "Run dry run" : "Run now" }}
      </BaseButton>

      <template v-if="isDryRun">
        <BaseButton v-if="!confirmingSend" variant="outline" :disabled="lifecycleStore.runLoading" @click="confirmingSend = true">
          Send for real anyway
        </BaseButton>
        <div v-else class="flex flex-wrap items-center gap-[1rem] rounded-[8px] border border-red-200 bg-red-50 p-[1rem]">
          <p class="text-[1.3rem] text-red-800">
            This ignores the dry-run switch and emails every store that qualifies. Test-stores-only mode still applies.
          </p>
          <BaseButton :loading="lifecycleStore.runLoading" @click="run(true)">Yes, send emails</BaseButton>
          <BaseButton variant="outline" @click="confirmingSend = false">Cancel</BaseButton>
        </div>
      </template>
    </div>

    <p v-if="lastResult" class="rounded-[8px] bg-slate-50 p-[1.2rem] text-[1.3rem] text-slate-800">
      Checked <strong>{{ lastResult.evaluatedCount }}</strong> stores for the week of {{ lastResult.weekStartDate }}:
      <strong>{{ lastResult.sentCount }}</strong> sent, <strong>{{ lastResult.dryRunCount }}</strong> dry run,
      <strong>{{ lastResult.skippedCount }}</strong> skipped, <strong>{{ lastResult.failedCount }}</strong> failed.
      <template v-if="!lastResult.enabled"> Messaging is switched off, so nothing was sent.</template>
    </p>
  </div>
</template>
