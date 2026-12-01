<script setup>
import DataTable from "~/components/table/DataTable.vue";
import CreateTemplateModal from "~/components/Dashboard/WhatsAppTemplates/CreateTemplateModal.vue";

definePageMeta({
  layout: "dashboard",
  middleware: "auth-middleware",
  name: "dashboard-whatsapp-templates",
});

const store = useAdminWhatsAppTemplatesStore();
const showCreate = ref(false);

const tableHeader = [
  { title: "Name", accessor: "name" },
  { title: "Category", accessor: "category" },
  { title: "Language", accessor: "language" },
  { title: "Status", accessor: "status" },
  { title: "Text", accessor: "body" },
  { title: "Why rejected", accessor: "rejectedReason" },
];

const statusClass = {
  APPROVED: "bg-[#B5F9B4] text-[#3CA745]",
  PENDING: "bg-[#FFF9C5] text-[#E79640]",
  REJECTED: "bg-[#FFBFBF] text-[#B42318]",
  PAUSED: "bg-[#FFE1C2] text-[#B45309]",
  DISABLED: "bg-[#F3F4F6] text-[#6B7280]",
};

onMounted(() => store.fetchTemplates());
</script>

<template>
  <div class="flex flex-col gap-[2rem]">
    <section class="flex flex-wrap items-center justify-between gap-[1.2rem] rounded-[8px] bg-white p-[2rem] shadow-sm">
      <div>
        <h1 class="text-[2rem] font-[700] text-slate-900">WhatsApp templates</h1>
        <p class="mt-[0.4rem] text-[1.4rem] text-slate-600">
          Message templates on the platform's WhatsApp business account. Meta reviews each one before it can be sent.
        </p>
      </div>
      <div class="flex gap-[1.2rem]">
        <BaseButton radius="8px" variant="outline" :loading="store.loading" @click="store.fetchTemplates()">Refresh</BaseButton>
        <BaseButton radius="8px" bold variant="primary" @click="showCreate = true">New template</BaseButton>
      </div>
    </section>

    <AppAlert v-if="store.loadError" tone="danger">{{ store.loadError }}</AppAlert>

    <section class="overflow-hidden rounded-[8px] bg-white shadow-sm">
      <DataTable
        :table-header="tableHeader"
        :table-data="store.templates"
        :loading="store.loading"
        :has-pagination="false"
        empty-state-title="No templates yet"
        empty-state-description="Create a template and submit it to Meta for review."
      >
        <template #cell(name)="{ row }">
          <span class="font-mono text-[1.2rem] font-[600]">{{ row.name }}</span>
        </template>
        <template #cell(status)="{ row }">
          <span
            :class="statusClass[row.status] || 'bg-gray-100 text-gray-600'"
            class="inline-flex items-center rounded-full px-[1rem] py-[0.3rem] text-[1.2rem] font-[500]"
          >
            {{ row.status }}
          </span>
        </template>
        <template #cell(body)="{ row }">
          <span class="line-clamp-2 max-w-[36rem]" :title="row.body">{{ row.body || "—" }}</span>
        </template>
        <template #cell(rejectedReason)="{ row }">
          {{ row.rejectedReason || "—" }}
        </template>
      </DataTable>
    </section>

    <CreateTemplateModal v-if="showCreate" @close="showCreate = false" />
  </div>
</template>
