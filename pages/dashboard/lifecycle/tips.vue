<script setup>
import { logger, formatDate } from "~/utils/helpers.js";
import { useVfm } from "vue-final-modal";
import DataTable from "~/components/table/DataTable.vue";
import LifecycleTipModal from "~/components/Modals/LifecycleTipModal.vue";
import { useAdminLifecycleStore } from "~/stores/adminLifecycle.store.js";
import { lifecycleStageLabels } from "~/utils/outreachFlags.js";
import { LIFECYCLE_STAGE_ORDER, lifecycleStageBadge } from "~/utils/lifecycle.js";

definePageMeta({
  layout: "dashboard",
  middleware: "auth-middleware",
  name: "dashboard-lifecycle-tips",
});

useHead({ title: "Lifecycle Tips - ShopSynch" });

const lifecycleStore = useAdminLifecycleStore();
const vfm = useVfm();

const stage = ref("");
const activeFilter = ref("");
const selectedTip = ref(null);

const stageOptions = [
  { label: "All stages", value: "" },
  // FIRST_SALE is not in the overview order but tips can still be written for it.
  ...[...LIFECYCLE_STAGE_ORDER, "FIRST_SALE"].map((stageCode) => ({ label: lifecycleStageLabels[stageCode], value: stageCode })),
];
const activeOptions = [
  { label: "Active and inactive", value: "" },
  { label: "Active only", value: "true" },
  { label: "Inactive only", value: "false" },
];

const tableHeader = [
  { title: "Tip", accessor: "title" },
  { title: "Stage", accessor: "stage" },
  { title: "Applies when", accessor: "triggerKey" },
  { title: "Priority", accessor: "priority" },
  { title: "Sent", accessor: "totalSent" },
  { title: "Worked", accessor: "effectivenessPercentage" },
  { title: "Status", accessor: "active" },
  { title: "Updated", accessor: "updatedAt" },
];

async function loadTips() {
  try {
    await lifecycleStore.fetchTips({
      stage: stage.value || undefined,
      active: activeFilter.value || undefined,
    });
  } catch (err) {
    logger.error("Failed to load the lifecycle tips", err);
  }
}

function openNewTip() {
  selectedTip.value = null;
  vfm.open("lifecycleTipModal");
}

function openTip(tipId) {
  selectedTip.value = lifecycleStore.tips.find((tip) => tip.id === tipId) || null;
  if (selectedTip.value) vfm.open("lifecycleTipModal");
}

onMounted(loadTips);
</script>

<template>
  <div class="space-y-[1.6rem] text-[1.4rem] text-dashboard_text_color pb-[4rem]">
    <DashboardLifecycleTabs />

    <section class="rounded-[8px] bg-white p-[2rem] shadow-sm space-y-[1.6rem]">
      <div class="flex flex-col gap-[1.2rem] lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 class="text-[2.2rem] font-[700] text-[#000]">Tips</h2>
          <p class="mt-[0.2rem] text-[1.3rem] text-slate-600">
            The advice in each weekly email. A store gets the highest priority active tip that matches it, and not the same tip twice
            within the cooldown. "Worked" is the share of stores whose problem was gone within 14 days of the email.
          </p>
        </div>
        <BaseButton class="w-fit" @click="openNewTip">New tip</BaseButton>
      </div>

      <div class="flex flex-wrap items-end gap-[1rem]">
        <div class="w-full sm:w-[24rem]">
          <BaseSelectInput v-model="stage" name="stage" label="Stage" :options="stageOptions" @update:model-value="loadTips" />
        </div>
        <div class="w-full sm:w-[24rem]">
          <BaseSelectInput
            v-model="activeFilter"
            name="active"
            label="Status"
            :options="activeOptions"
            @update:model-value="loadTips"
          />
        </div>
      </div>
    </section>

    <div v-if="lifecycleStore.tipsError" class="rounded-[8px] border border-red-200 bg-red-50 p-[1.6rem] text-red-700">
      {{ lifecycleStore.tipsError }}
    </div>

    <section class="rounded-[8px] bg-white p-[2rem] shadow-sm">
      <DataTable
        :table-header="tableHeader"
        :table-data="lifecycleStore.tips"
        :loading="lifecycleStore.tipsLoading"
        :has-pagination="false"
        has-action
        has-edit
        @edit="openTip"
      >
        <template #cell(title)="{ row }">
          <div class="space-y-[0.2rem] max-w-[34rem]">
            <p class="font-[700] text-[#000]">{{ row.title }}</p>
            <p class="text-[1.2rem] text-dashboard_text_color">{{ row.key }}</p>
            <p class="text-[1.2rem] text-slate-500 truncate" :title="row.subject">{{ row.subject }}</p>
          </div>
        </template>

        <template #cell(stage)="{ row }">
          <span :class="['inline-flex rounded-full px-[1rem] py-[0.2rem] text-[1.2rem] font-[700]', lifecycleStageBadge[row.stage] || 'bg-slate-100 text-slate-700']">
            {{ lifecycleStageLabels[row.stage] || row.stage }}
          </span>
        </template>

        <template #cell(totalSent)="{ row }">
          <p>{{ row.totalSent }}</p>
        </template>

        <template #cell(effectivenessPercentage)="{ row }">
          <p v-if="!row.totalSent" class="text-slate-400">Not sent yet</p>
          <div v-else>
            <p class="font-[700]">{{ Number(row.effectivenessPercentage).toFixed(0) }}%</p>
            <p class="text-[1.2rem] text-dashboard_text_color">{{ row.gapClosedCount }} of {{ row.totalSent }}</p>
          </div>
        </template>

        <template #cell(active)="{ row }">
          <span
            :class="[
              'inline-flex rounded-full px-[1rem] py-[0.2rem] text-[1.2rem] font-[700]',
              row.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700',
            ]"
          >
            {{ row.active ? "Active" : "Inactive" }}
          </span>
        </template>

        <template #cell(updatedAt)="{ row }">
          <p>{{ formatDate(row.updatedAt) }}</p>
          <p class="text-[1.2rem] text-dashboard_text_color">Version {{ row.version }}</p>
        </template>
      </DataTable>
    </section>

    <ClientOnly>
      <LifecycleTipModal :tip="selectedTip" @saved="loadTips" @closed="selectedTip = null" />
    </ClientOnly>
  </div>
</template>
