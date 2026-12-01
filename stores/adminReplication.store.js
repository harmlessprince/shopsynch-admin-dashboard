import { defineStore } from "pinia";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";
import { useToastStore } from "~/stores/toast.store.js";
import { resyncMerchantsSchema } from "~/schemas/replication.schema.ts";
import { logger } from "~/utils/helpers.js";

export const useAdminReplicationStore = defineStore("adminReplicationStore", () => {
    const { post } = useApiService();
    const toastStore = useToastStore();

    const resyncing = ref(false);
    const result = ref(null);

    async function resyncMerchants(payload) {
        const body = resyncMerchantsSchema.parse(payload);
        resyncing.value = true;
        result.value = null;
        try {
            const response = await post(endpoints.admin.replication.resyncMerchants, body, { forceMode: "live" });
            result.value = response?.data ?? null;
            const failed = result.value?.failed ?? 0;
            if (failed > 0) {
                toastStore.error(`${failed} record(s) did not reach test mode. Try again.`, "");
            } else {
                toastStore.success("Records sent to test mode", "");
            }
            return result.value;
        } catch (error) {
            logger.error("Failed to resync stores to test mode", error);
            throw error;
        } finally {
            resyncing.value = false;
        }
    }

    return { resyncing, result, resyncMerchants };
});
