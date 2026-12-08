import { defineStore } from "pinia";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";
import { useToastStore } from "~/stores/toast.store.js";
import { logger } from "~/utils/helpers.js";
import { normalizeFieldErrors, zodFieldErrors } from "~/utils/billingAdminWrite.js";
import { grantWhatsAppCreditsSchema } from "~/schemas/whatsAppCreditGrant.schema";

const live = { forceMode: "live", silent: true };

// Silent requests skip the global toast, so a 400 business refusal and 422 field errors are read here and shown inline.
const readFailure = (err) => {
    const status = err?.response?.status || err?.statusCode;
    const data = err?.data || err?.response?._data || {};
    const fieldErrors = normalizeFieldErrors(data.errors);
    const message = data.message || data.description || "This could not be completed. Please try again.";
    return { fieldErrors, formError: status === 422 && Object.keys(fieldErrors).length ? "" : message };
};

export const useAdminWhatsAppCreditsStore = defineStore("adminWhatsAppCreditsStore", () => {
    const { post } = useApiService();
    const toastStore = useToastStore();

    const saving = ref(false);
    const fieldErrors = ref({});
    const formError = ref("");

    function clearFormErrors() {
        fieldErrors.value = {};
        formError.value = "";
    }

    // A field's error described the value that was typed before; clear it as soon as the admin edits that field.
    function clearFieldError(field) {
        if (fieldErrors.value[field]) {
            const { [field]: cleared, ...remaining } = fieldErrors.value;
            fieldErrors.value = remaining;
        }
    }

    // Gives a store free WhatsApp message credits. `form.grantKey` makes a repeated send grant once (a double click
    // or a retry after a timeout), so the page generates one per open form.
    async function grant(tenantId, form) {
        clearFormErrors();
        const parsed = grantWhatsAppCreditsSchema.safeParse(form);
        if (!parsed.success) {
            fieldErrors.value = zodFieldErrors(parsed.error);
            return false;
        }
        saving.value = true;
        try {
            const url = endpoints.admin.whatsappWallets.grantCredits.replace(":tenantId", encodeURIComponent(tenantId));
            const response = await post(url, parsed.data, live);
            if (response?.data === false) {
                toastStore.success("These credits were already granted, so nothing more was added.", "Already granted");
            } else {
                toastStore.success(`${parsed.data.quantity} message credits granted. Recorded in the audit log with your reason.`, "Granted");
            }
            return true;
        } catch (err) {
            logger.error("Failed to grant WhatsApp credits", err);
            ({ fieldErrors: fieldErrors.value, formError: formError.value } = readFailure(err));
            return false;
        } finally {
            saving.value = false;
        }
    }

    return { saving, fieldErrors, formError, grant, clearFormErrors, clearFieldError };
});
