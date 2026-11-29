import { defineStore } from "pinia";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";
import { useBillingWriteState } from "~/utils/billingAdminWrite.js";
import {
    entitlementsFollowingPreviewSchema,
    entitlementsFollowingConfirmSchema,
} from "~/schemas/entitlementsFollowing.schema";

export const useAdminEntitlementsFollowingStore = defineStore("adminEntitlementsFollowingStore", () => {
    const { post } = useApiService();
    const { saving, actionError, clearErrors, fieldError, parse, runWrite } = useBillingWriteState("Entitlement following");

    const preview = ref(null);
    const opts = { forceMode: "live", silent: true };

    function resetPreview() {
        preview.value = null;
        clearErrors();
    }

    // The dry run changes nothing; the API lists every merchant it would change, leave alone or skip.
    async function previewChange(raw) {
        clearErrors();
        preview.value = null;
        const payload = parse(entitlementsFollowingPreviewSchema, raw);
        if (!payload) return null;
        const result = await runWrite(() => post(endpoints.admin.billing.entitlementsFollowing.preview, payload, opts));
        preview.value = result;
        return result;
    }

    async function confirmChange(raw) {
        clearErrors();
        const payload = parse(entitlementsFollowingConfirmSchema, raw);
        if (!payload) return null;
        const saved = await runWrite(
            () => post(endpoints.admin.billing.entitlementsFollowing.confirm, payload, opts),
            "Entitlement following updated",
        );
        if (saved) preview.value = null;
        return saved;
    }

    return { saving, actionError, preview, fieldError, resetPreview, previewChange, confirmChange };
});
