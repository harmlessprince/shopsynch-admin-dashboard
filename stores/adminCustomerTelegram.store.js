import { defineStore } from "pinia";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";
import { useToastStore } from "~/stores/toast.store.js";

// Customer shopping bot webhook status. Requests are silent so the card can show a refusal beside its
// controls instead of a second toast. The customer bot only exists on the live backend.
const requestOptions = { forceMode: "live", silent: true };

function messageFrom(err, fallback) {
    return err?.data?.message || err?.message || fallback;
}

export const useAdminCustomerTelegramStore = defineStore("adminCustomerTelegramStore", () => {
    const { get, post, delete: del } = useApiService();
    const toastStore = useToastStore();

    const status = ref(null);
    const loading = ref(false);
    const acting = ref(false);
    const error = ref("");

    async function run(call, fallback, successMessage) {
        error.value = "";
        try {
            const response = await call();
            if (response?.data) status.value = response.data;
            if (successMessage) toastStore.success(response?.message || successMessage, "");
            return response;
        } catch (err) {
            error.value = messageFrom(err, fallback);
            return null;
        }
    }

    async function fetchStatus() {
        loading.value = true;
        try {
            return await run(
                () => get(endpoints.admin.customerTelegram.webhook, {}, requestOptions),
                "Unable to load the customer bot status."
            );
        } finally {
            loading.value = false;
        }
    }

    async function register() {
        acting.value = true;
        try {
            return await run(
                () => post(endpoints.admin.customerTelegram.registerWebhook, null, requestOptions),
                "Unable to register the customer bot webhook.",
                "Customer bot webhook registered"
            );
        } finally {
            acting.value = false;
        }
    }

    async function remove() {
        acting.value = true;
        try {
            return await run(
                () => del(endpoints.admin.customerTelegram.webhook, requestOptions),
                "Unable to remove the customer bot webhook.",
                "Customer bot webhook removed"
            );
        } finally {
            acting.value = false;
        }
    }

    return { status, loading, acting, error, fetchStatus, register, remove };
});
