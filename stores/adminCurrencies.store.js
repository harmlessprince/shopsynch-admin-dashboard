import { defineStore } from "pinia";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";

// The supported-currency catalogue lives in the backend (GET /v1/currencies); this app keeps no list of its own.
export const useAdminCurrenciesStore = defineStore("adminCurrenciesStore", () => {
    const { get } = useApiService();

    const storeCurrencies = ref([]);
    const loading = ref(false);

    // Currencies a store can price in. Loaded once; a failed load leaves the list empty and the picker keeps
    // the merchant's current currency so nothing can be lost by saving.
    async function fetchStoreCurrencies() {
        if (storeCurrencies.value.length) return;
        loading.value = true;
        try {
            const response = await get(endpoints.currencies, { purpose: "store" }, { forceMode: "live" });
            storeCurrencies.value = Array.isArray(response?.data) ? response.data : [];
        } finally {
            loading.value = false;
        }
    }

    return { storeCurrencies, loading, fetchStoreCurrencies };
});
