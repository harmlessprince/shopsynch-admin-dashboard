import { defineStore } from "pinia";
import { endpoints } from "~/utils/endpoints.js";
import { useApiService } from "~/services/apiService.js";
import { listCurrencies, setCurrencyCatalogue } from "~/utils/currencyCatalogue.js";

// The supported-currency catalogue lives in the backend (GET /v1/currencies); this app keeps no list of its own,
// only the copy it last fetched (utils/currencyCatalogue.js).
export const useAdminCurrenciesStore = defineStore("adminCurrenciesStore", () => {
    const { get } = useApiService();

    const loading = ref(false);
    const loaded = ref(false);

    // Currencies a store can price in.
    const storeCurrencies = computed(() => listCurrencies("store"));

    // Loaded once. A failed load leaves the last copy in place, and the picker keeps the merchant's current
    // currency so saving can never change it silently.
    async function fetchCurrencies() {
        if (loaded.value) return;
        loading.value = true;
        try {
            const response = await get(endpoints.currencies, {}, { forceMode: "live" });
            if (Array.isArray(response?.data) && response.data.length) {
                setCurrencyCatalogue(response.data);
                loaded.value = true;
            }
        } finally {
            loading.value = false;
        }
    }

    return { storeCurrencies, loading, fetchCurrencies };
});
