import { defineStore } from "pinia";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";
import { useToastStore } from "~/stores/toast.store.js";
import { chunkTenantIds, previewMerchantResyncSchema, resyncMerchantsSchema } from "~/schemas/replication.schema.ts";
import { logger } from "~/utils/helpers.js";

export const useAdminReplicationStore = defineStore("adminReplicationStore", () => {
    const { post } = useApiService();
    const toastStore = useToastStore();

    const previewing = ref(false);
    const preview = ref(null);
    const resyncing = ref(false);
    const batchesDone = ref(0);
    const batchesTotal = ref(0);
    const result = ref(null);

    function clearOutcome() {
        preview.value = null;
        result.value = null;
        batchesDone.value = 0;
        batchesTotal.value = 0;
    }

    // Dry run. An empty list checks every store. Nothing is sent. keepResult keeps the last send on screen, for the
    // check that follows it.
    async function previewMerchants(payload = { tenantIds: [] }, { keepResult = false } = {}) {
        const body = previewMerchantResyncSchema.parse(payload);
        previewing.value = true;
        if (keepResult) {
            preview.value = null;
        } else {
            clearOutcome();
        }
        try {
            const response = await post(endpoints.admin.replication.previewMerchants, body, { forceMode: "live" });
            preview.value = response?.data ?? null;
            return preview.value;
        } catch (error) {
            logger.error("Failed to check which stores need a resend to test mode", error);
            throw error;
        } finally {
            previewing.value = false;
        }
    }

    // Sends the stores 10 at a time. Stops at the first batch that errors, so the totals so far stay on screen.
    async function resyncInBatches(tenantIds) {
        const batches = chunkTenantIds(tenantIds);
        resyncing.value = true;
        result.value = { sentByCollection: {}, failed: 0 };
        batchesDone.value = 0;
        batchesTotal.value = batches.length;
        try {
            for (const batch of batches) {
                const body = resyncMerchantsSchema.parse({ tenantIds: batch });
                const response = await post(endpoints.admin.replication.resyncMerchants, body, { forceMode: "live" });
                const batchResult = response?.data ?? { sentByCollection: {}, failed: 0 };
                for (const [collection, count] of Object.entries(batchResult.sentByCollection ?? {})) {
                    result.value.sentByCollection[collection] = (result.value.sentByCollection[collection] ?? 0) + count;
                }
                result.value.failed += batchResult.failed ?? 0;
                batchesDone.value += 1;
            }
            if (result.value.failed > 0) {
                toastStore.error(`${result.value.failed} record(s) did not reach test mode. Run a dry run again.`, "");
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

    return { previewing, preview, resyncing, batchesDone, batchesTotal, result, clearOutcome, previewMerchants, resyncInBatches };
});
