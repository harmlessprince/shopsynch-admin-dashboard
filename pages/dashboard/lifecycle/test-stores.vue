<script setup>
import { logger } from "~/utils/helpers.js";
import DataTable from "~/components/table/DataTable.vue";
import { useAdminLifecycleStore } from "~/stores/adminLifecycle.store.js";
import { classificationBadge } from "~/utils/lifecycle.js";

definePageMeta({
  layout: "dashboard",
  middleware: "auth-middleware",
  name: "dashboard-lifecycle-test-stores",
});

useHead({ title: "Lifecycle Test Stores - ShopSynch" });

const lifecycleStore = useAdminLifecycleStore();
const router = useRouter();
const switchingTenantId = ref("");

const tableHeader = [
  { title: "Store", accessor: "storeName" },
  { title: "Kind", accessor: "classification" },
  { title: "Owner email", accessor: "ownerEmail" },
  { title: "Store status", accessor: "active" },
];

async function loadTestStores() {
  try {
    await lifecycleStore.fetchTestStores();
  } catch (err) {
    logger.error("Failed to load the lifecycle test stores", err);
  }
}

// Turning a store off removes it from this list, so the list is loaded again.
async function turnOff(tenantId) {
  switchingTenantId.value = tenantId;
  try {
    await lifecycleStore.setTestEnabled(tenantId, false);
    await loadTestStores();
  } catch (err) {
    logger.error("Failed to turn off test emails for a store", err);
  } finally {
    switchingTenantId.value = "";
  }
}

onMounted(loadTestStores);
</script>

<template>
  <div class="space-y-[1.6rem] text-[1.4rem] text-dashboard_text_color pb-[4rem]">
    <DashboardLifecycleTabs />

    <section class="rounded-[8px] bg-white p-[2rem] shadow-sm space-y-[0.8rem]">
      <h2 class="text-[2.2rem] font-[700] text-[#000]">Test stores</h2>
      <p class="text-[1.3rem] text-slate-600">
        Internal and test stores that receive lifecycle emails, so you can check the copy before real merchants see it. Real stores
        are never listed here. To add a store, open it from the Overview list and choose "Preview email".
      </p>
    </section>

    <div v-if="lifecycleStore.testStoresError" class="rounded-[8px] border border-red-200 bg-red-50 p-[1.6rem] text-red-700">
      {{ lifecycleStore.testStoresError }}
    </div>

    <section class="rounded-[8px] bg-white p-[2rem] shadow-sm">
      <DataTable
        :table-header="tableHeader"
        :table-data="lifecycleStore.testStores"
        :loading="lifecycleStore.testStoresLoading"
        :has-pagination="false"
        has-action
        has-show
        @show="router.push(`/dashboard/merchants/${$event}`)"
      >
        <template #cell(storeName)="{ row }">
          <div class="space-y-[0.2rem]">
            <NuxtLink :to="`/dashboard/merchants/${row.tenantId}`" class="font-[700] text-primary hover:underline" @click.stop>
              {{ row.storeName || row.slug || row.tenantId }}
            </NuxtLink>
            <p class="text-[1.2rem] text-dashboard_text_color">{{ row.slug || row.tenantId }}</p>
          </div>
        </template>

        <template #cell(classification)="{ row }">
          <span :class="['inline-flex rounded-full px-[1rem] py-[0.2rem] text-[1.2rem] font-[700]', classificationBadge[row.classification]?.class]">
            {{ classificationBadge[row.classification]?.label || row.classification }}
          </span>
        </template>

        <template #cell(ownerEmail)="{ row }">
          <span :class="row.ownerEmail ? 'text-slate-900' : 'text-slate-400'">{{ row.ownerEmail || "No owner" }}</span>
        </template>

        <template #cell(active)="{ row }">
          <span :class="['inline-flex rounded-full px-[1rem] py-[0.2rem] text-[1.2rem] font-[700]', row.active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700']">
            {{ row.active ? "Active" : "Inactive" }}
          </span>
        </template>

        <template #more-actions="{ data }">
          <button type="button" role="menuitem" class="dt-action-item" :disabled="switchingTenantId === data.tenantId" @click="turnOff(data.tenantId)">
            <span class="material-symbols-outlined" aria-hidden="true">mail_off</span>
            <p>Turn off test emails</p>
          </button>
        </template>
      </DataTable>
    </section>
  </div>
</template>
