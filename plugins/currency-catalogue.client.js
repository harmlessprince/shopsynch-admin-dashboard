import { useAdminCurrenciesStore } from '~/stores/adminCurrencies.store.js'

// Refreshes the supported-currency catalogue in the background. Nothing waits on it: the last copy is already in use.
export default defineNuxtPlugin(() => {
  useAdminCurrenciesStore().fetchCurrencies()
})
