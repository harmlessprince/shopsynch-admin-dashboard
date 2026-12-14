import { shallowRef } from 'vue'

// The supported-currency catalogue. The backend owns the list (GET /v1/currencies); this file only holds the copy the
// app last fetched, so symbols, flags and pickers all read one place. Nothing here lists currencies by hand.
const CACHE_KEY = 'shopsynch_admin_currency_catalogue_v1'

// The currency a store prices in until it picks another, and what money with no currency is shown in.
export const PLATFORM_DEFAULT_CURRENCY = 'NGN'

// Only until the catalogue has loaded once: the platform default currency never shows as a bare code.
const PLATFORM_DEFAULT = [{
  code: PLATFORM_DEFAULT_CURRENCY, name: 'Nigerian naira', symbol: '₦', flagCountryCode: 'ng', kind: 'FIAT',
  largeDenomination: true, supportedForStores: true, supportedForLiveRates: true, sortOrder: 0,
}]

function readCache() {
  try {
    if (typeof localStorage === 'undefined') return null
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null')
    return Array.isArray(parsed) && parsed.length ? parsed : null
  } catch {
    return null
  }
}

export const currencyCatalogue = shallowRef(readCache() || PLATFORM_DEFAULT)

// Replaces the catalogue with what the backend returned, and remembers it for the next visit.
export function setCurrencyCatalogue(list) {
  if (!Array.isArray(list) || !list.length) return
  currencyCatalogue.value = [...list].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(CACHE_KEY, JSON.stringify(currencyCatalogue.value))
  } catch {
    // Storage can be blocked; the in-memory copy still works.
  }
}

export function getCurrency(code) {
  const wanted = String(code || '').trim().toUpperCase()
  return wanted ? currencyCatalogue.value.find((currency) => currency.code === wanted) || null : null
}

// purpose: 'store' (a store can price in it) or 'liveRates' (a merchant can track its rate); omit for all.
export function listCurrencies(purpose) {
  if (purpose === 'store') return currencyCatalogue.value.filter((currency) => currency.supportedForStores)
  if (purpose === 'liveRates') return currencyCatalogue.value.filter((currency) => currency.supportedForLiveRates)
  return currencyCatalogue.value
}

/**
 * Returns the display symbol for a currency code (e.g. NGN -> "₦", CAD -> "CA$"). A lettered sign (AED, KSh) gets a
 * trailing space so it reads "AED 1,000". Unknown codes show as the code.
 */
export function getCurrencySymbol(currency) {
  if (!currency) return ''
  const upper = String(currency).trim().toUpperCase()
  const known = getCurrency(upper)
  if (known) return /[A-Za-z]$/.test(known.symbol) ? `${known.symbol} ` : known.symbol
  // Already a symbol like "₦" or "$"
  if (upper.length <= 2) return currency
  return `${upper} `
}

/** Returns the plain-word name of a currency code ("Nigerian naira"), falling back to the code itself. */
export function getCurrencyName(currency) {
  const code = String(currency || '').trim().toUpperCase()
  if (!code) return ''
  const known = getCurrency(code)
  if (known?.name) return known.name.charAt(0).toUpperCase() + known.name.slice(1)
  try {
    return new Intl.DisplayNames(['en'], { type: 'currency' }).of(code) || code
  } catch {
    return code
  }
}

// True for money whose everyday prices run into the thousands (naira, shillings, yen), so neat prices round to
// tens, hundreds or thousands. The catalogue decides.
export function isLargeDenominationCurrency(currency) {
  return Boolean(getCurrency(currency)?.largeDenomination)
}
