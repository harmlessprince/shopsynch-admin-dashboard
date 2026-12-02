import { defineStore } from "pinia";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";
import { useToastStore } from "~/stores/toast.store.js";
import { logger } from "~/utils/helpers.js";
import { normalizeFieldErrors, zodFieldErrors } from "~/utils/billingAdminWrite.js";
import { createWhatsAppTemplateSchema } from "~/schemas/whatsappTemplate.schema";

const live = { forceMode: "live", silent: true };

// Silent requests skip the global toast, so 400 refusals (Meta's short reason) and 422 field errors are read here and shown inline.
const readFailure = (err) => {
    const status = err?.response?.status || err?.statusCode;
    const data = err?.data || err?.response?._data || {};
    const fieldErrors = normalizeFieldErrors(data.errors);
    const message = data.message || data.description || "This could not be completed. Please try again.";
    return { status, fieldErrors, formError: status === 422 && Object.keys(fieldErrors).length ? "" : message };
};

// The message templates on the platform's own WhatsApp business account. Creating one submits it to Meta for review and sends
// nothing to anyone. Fields: id, name, category, language, status (PENDING | APPROVED | REJECTED | PAUSED | DISABLED), rejectedReason, body.
export const useAdminWhatsAppTemplatesStore = defineStore("adminWhatsAppTemplatesStore", () => {
    const { get, post } = useApiService();
    const toastStore = useToastStore();

    const templates = ref([]);
    const loading = ref(false);
    const loadError = ref("");

    const saving = ref(false);
    const fieldErrors = ref({});
    const formError = ref("");

    function clearFormErrors() {
        fieldErrors.value = {};
        formError.value = "";
    }

    async function fetchTemplates() {
        loading.value = true;
        loadError.value = "";
        try {
            const response = await get(endpoints.admin.whatsappTemplates.list, {}, live);
            templates.value = Array.isArray(response?.data) ? response.data : [];
        } catch (err) {
            logger.error("Failed to load WhatsApp templates", err);
            templates.value = [];
            loadError.value = readFailure(err).formError;
        } finally {
            loading.value = false;
        }
    }

    // Returns true when Meta accepted the template for review.
    async function createTemplate(form) {
        clearFormErrors();
        const parsed = createWhatsAppTemplateSchema.safeParse(form);
        if (!parsed.success) {
            fieldErrors.value = zodFieldErrors(parsed.error);
            return false;
        }
        saving.value = true;
        try {
            await post(endpoints.admin.whatsappTemplates.create, parsed.data, live);
            toastStore.success("Submitted to Meta for review. It shows as pending until Meta decides.", "Template submitted");
            await fetchTemplates();
            return true;
        } catch (err) {
            logger.error("Failed to create a WhatsApp template", err);
            ({ fieldErrors: fieldErrors.value, formError: formError.value } = readFailure(err));
            return false;
        } finally {
            saving.value = false;
        }
    }

    return { templates, loading, loadError, saving, fieldErrors, formError, clearFormErrors, fetchTemplates, createTemplate };
});
