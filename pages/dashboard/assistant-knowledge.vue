<script setup>
import { useModal } from "vue-final-modal";
import ConfirmModal from "~/components/Modals/ConfirmModal.vue";
import { logger } from "~/utils/helpers.js";

definePageMeta({
  layout: "dashboard",
  middleware: "auth-middleware",
  name: "dashboard-assistant-knowledge",
});

const knowledgeStore = useAdminAssistantKnowledgeStore();
const rebuildIndex = ref(false);
let refreshTimer = null;

const isRunning = computed(() => knowledgeStore.status?.running === true);
const warnings = computed(() => knowledgeStore.status?.warnings ?? []);
const latestRun = computed(() => knowledgeStore.status?.latestRun ?? null);

async function refresh() {
  try {
    await knowledgeStore.fetchStatus();
  } catch (err) {
    logger.error("Failed to load the knowledge base status", err);
  }
}

function formatTime(value) {
  return value ? new Date(value).toLocaleString() : "-";
}

const confirmModal = useModal({
  component: ConfirmModal,
  attrs: {
    modalTitle: "Re-embed every help-guide chunk",
    prompt:
      "Every chunk is embedded again with the model configured on the server. Nothing is changed unless every chunk succeeds. With the index rebuilt, help search uses keywords only until the new index finishes building.",
    confirmLabel: "Re-embed",
    variant: "primary",
    async onConfirm() {
      confirmModal.close();
      try {
        await knowledgeStore.startReembed(rebuildIndex.value);
        await refresh();
      } catch (err) {
        logger.error("Failed to start re-embedding", err);
      }
    },
  },
});

watch(isRunning, (running) => {
  clearInterval(refreshTimer);
  if (running) {
    refreshTimer = setInterval(refresh, 4000);
  }
});

onMounted(refresh);
onBeforeUnmount(() => clearInterval(refreshTimer));
</script>

<template>
  <div class="space-y-[1.6rem] text-[1.4rem] text-dashboard_text_color">
    <section class="rounded-[8px] bg-white p-[2rem] shadow-sm">
      <h1 class="text-[2rem] font-[700] text-[#000]">Assistant Knowledge Base</h1>
      <p class="mt-[0.4rem]">
        The help-guide chunks Aisha searches. Re-embedding redoes the search vectors only. Changed guide text still
        comes from the "Sync Assistant Knowledge Base" workflow.
      </p>
    </section>

    <div v-if="knowledgeStore.error" class="rounded-[8px] border border-red-200 bg-red-50 p-[1.6rem] text-red-700">
      {{ knowledgeStore.error }}
    </div>

    <p v-if="knowledgeStore.loading && !knowledgeStore.status" class="rounded-[8px] bg-white p-[2rem] shadow-sm">Loading...</p>

    <template v-if="knowledgeStore.status">
      <div v-if="warnings.length" class="space-y-[0.6rem] rounded-[8px] border border-amber-200 bg-amber-50 p-[1.6rem] text-amber-900">
        <p v-for="warning in warnings" :key="warning">{{ warning }}</p>
      </div>
      <div v-else class="rounded-[8px] border border-green-200 bg-green-50 p-[1.6rem] text-green-800">
        Stored vectors and the vector index match the configured embedding settings.
      </div>

      <section class="grid gap-[1.6rem] rounded-[8px] bg-white p-[2rem] shadow-sm md:grid-cols-2">
        <div>
          <h2 class="text-[1.6rem] font-[700] text-[#000]">Configured now</h2>
          <dl class="mt-[1rem] space-y-[0.6rem]">
            <div class="flex justify-between gap-[1rem]"><dt>Model</dt><dd class="font-[700]">{{ knowledgeStore.status.configuredEmbeddingModel }}</dd></div>
            <div class="flex justify-between gap-[1rem]"><dt>Numbers per vector</dt><dd class="font-[700]">{{ knowledgeStore.status.configuredDimensions }}</dd></div>
            <div class="flex justify-between gap-[1rem]"><dt>Match threshold</dt><dd class="font-[700]">{{ knowledgeStore.status.similarityThreshold }}</dd></div>
          </dl>
        </div>
        <div>
          <h2 class="text-[1.6rem] font-[700] text-[#000]">Stored</h2>
          <dl class="mt-[1rem] space-y-[0.6rem]">
            <div class="flex justify-between gap-[1rem]"><dt>Guides</dt><dd class="font-[700]">{{ knowledgeStore.status.totalDocuments }}</dd></div>
            <div class="flex justify-between gap-[1rem]"><dt>Chunks</dt><dd class="font-[700]">{{ knowledgeStore.status.totalChunks }}</dd></div>
            <div v-for="count in knowledgeStore.status.storedEmbeddings" :key="`${count.embeddingModel}-${count.vectorSize}`" class="flex justify-between gap-[1rem]">
              <dt>{{ count.embeddingModel || "no model recorded" }} ({{ count.vectorSize }} numbers)</dt>
              <dd class="font-[700]">{{ count.chunks }}</dd>
            </div>
            <div class="flex justify-between gap-[1rem]">
              <dt>Vector index</dt>
              <dd class="font-[700]">
                <template v-if="knowledgeStore.status.vectorIndexExists === null">unreadable</template>
                <template v-else-if="!knowledgeStore.status.vectorIndexExists">missing</template>
                <template v-else>{{ knowledgeStore.status.vectorIndexQueryable === false ? "building" : "ready" }}, {{ knowledgeStore.status.vectorIndexDimensions ?? "?" }} numbers</template>
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section class="space-y-[1.2rem] rounded-[8px] bg-white p-[2rem] shadow-sm">
        <h2 class="text-[1.6rem] font-[700] text-[#000]">Re-embed everything</h2>
        <label class="flex items-center gap-[0.8rem]">
          <input v-model="rebuildIndex" type="checkbox" :disabled="isRunning" />
          Also rebuild the vector index (needed when the number of numbers per vector changed)
        </label>
        <BaseButton :loading="knowledgeStore.starting" :disabled="isRunning || knowledgeStore.starting" @click="confirmModal.open()">
          {{ isRunning ? "Running..." : "Re-embed all chunks" }}
        </BaseButton>
        <div v-if="latestRun" class="rounded-[8px] border border-slate-100 p-[1.4rem]">
          <p class="font-[700] text-[#000]">Latest run: {{ latestRun.status }}</p>
          <p>Started {{ formatTime(latestRun.startedAt) }}, finished {{ formatTime(latestRun.finishedAt) }}</p>
          <p>{{ latestRun.embeddedChunks }} of {{ latestRun.totalChunks }} chunks embedded with {{ latestRun.embeddingModel }}<span v-if="latestRun.skippedChangedChunks">, {{ latestRun.skippedChangedChunks }} left for the next guide sync</span></p>
          <p v-if="latestRun.rebuildIndex">Index rebuilt: {{ latestRun.indexRebuilt ? "yes" : "no" }}</p>
          <p v-if="latestRun.error" class="text-red-700">{{ latestRun.error }}</p>
        </div>
      </section>

      <section v-if="knowledgeStore.runs.length > 1" class="rounded-[8px] bg-white p-[2rem] shadow-sm">
        <h2 class="text-[1.6rem] font-[700] text-[#000]">Recent runs</h2>
        <ul class="mt-[1rem] space-y-[0.6rem]">
          <li v-for="run in knowledgeStore.runs" :key="run.id" class="flex justify-between gap-[1rem]">
            <span>{{ formatTime(run.startedAt) }}</span>
            <span>{{ run.embeddingModel }}</span>
            <span class="font-[700]">{{ run.status }}</span>
          </li>
        </ul>
      </section>
    </template>

    <ConfirmModal />
  </div>
</template>
