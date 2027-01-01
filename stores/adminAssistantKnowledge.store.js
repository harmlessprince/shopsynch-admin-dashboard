import { defineStore } from "pinia";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";
import { useToastStore } from "~/stores/toast.store.js";
import { reembedKnowledgePayloadSchema } from "~/schemas/assistantKnowledge.schema";

export const useAdminAssistantKnowledgeStore = defineStore("adminAssistantKnowledgeStore", () => {
    const { get, post } = useApiService();
    const toastStore = useToastStore();

    const status = ref(null);
    const runs = ref([]);
    const loading = ref(false);
    const starting = ref(false);
    const error = ref("");

    async function fetchStatus() {
        loading.value = true;
        error.value = "";
        try {
            const [statusResponse, runsResponse] = await Promise.all([
                get(endpoints.admin.assistantKnowledge.status, {}, { forceMode: "live" }),
                get(endpoints.admin.assistantKnowledge.runs, {}, { forceMode: "live" }),
            ]);
            status.value = statusResponse?.data ?? null;
            runs.value = Array.isArray(runsResponse?.data) ? runsResponse.data : [];
        } catch (err) {
            error.value = "Unable to load the knowledge base status.";
            throw err;
        } finally {
            loading.value = false;
        }
    }

    async function startReembed(rebuildIndex) {
        starting.value = true;
        try {
            const payload = reembedKnowledgePayloadSchema.parse({ rebuildIndex });
            const response = await post(endpoints.admin.assistantKnowledge.reembed, payload, { forceMode: "live" });
            if (response) {
                toastStore.success("Re-embedding started", "It runs in the background. This page refreshes while it runs.");
            }
            return response;
        } finally {
            starting.value = false;
        }
    }

    return { status, runs, loading, starting, error, fetchStatus, startReembed };
});
