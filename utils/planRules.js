// Pure logic behind the typed plan rules editor. No Vue here, so it can be unit tested.
//
// Edit model: `edits` holds only what the admin touched, keyed by rule code. Everything else is written back
// exactly as in the source, so an untouched rule keeps its original value and type, and an untouched catalogue
// rule never becomes a key.
//   feature -> boolean            limit -> text ('' = not set)       area -> text ('' = not set)
//   other boolean -> boolean      other number / string -> text
import {
  planAreaValues,
  limitRuleEditSchema,
  featureRuleEditSchema,
  areaRuleEditSchema,
  otherNumberEditSchema,
  otherStringEditSchema,
  otherBooleanEditSchema,
} from "../schemas/planRules.schema.ts";

const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj || {}, key);

export const indexCatalogue = (catalogue) => new Map((catalogue || []).map((def) => [def.code, def]));

// 'feature' | 'limit' | 'area' for catalogue rules.
export const areaOptions = (def) => (Array.isArray(def?.allowedValues) && def.allowedValues.length ? def.allowedValues : [...planAreaValues]);

// How an uncatalogued value is edited, by its runtime type. Anything else is shown read-only.
export function otherKind(value) {
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") return "number";
  if (typeof value === "string") return "string";
  return "json";
}

// The state a toggle shows for the source value. A missing key means the rule default (`defaultOn`, false for features).
export function effectiveToggle(def, source) {
  const value = source?.[def.code];
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return Boolean(def.defaultOn);
}

const toText = (value) => (value === null || value === undefined ? "" : String(value));

// What the editor shows for an untouched rule. An edit equal to this is no edit.
export function initialRaw(source, code, def) {
  const value = source?.[code];
  if (def) {
    if (def.kind === "feature") return effectiveToggle(def, source);
    return toText(value);
  }
  return otherKind(value) === "boolean" ? value : toText(value);
}

export const jsonText = (value) => {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

// Codes in the source that the catalogue does not describe.
export function otherCodes(source, catalogue) {
  const known = indexCatalogue(catalogue);
  return Object.keys(source || {}).filter((code) => !known.has(code));
}

export const isNewRule = (source, code) => !has(source, code);

const firstMessage = (result) => result.error?.issues?.[0]?.message || "Not a valid value.";

function parseEdit(def, source, code, raw) {
  if (def) {
    if (def.kind === "feature") return featureRuleEditSchema.safeParse(raw);
    if (def.kind === "limit") return limitRuleEditSchema.safeParse(raw);
    if (def.kind === "area") return areaRuleEditSchema(areaOptions(def)).safeParse(raw);
    return { success: true, data: raw };
  }
  const kind = otherKind(source?.[code]);
  if (kind === "boolean") return otherBooleanEditSchema.safeParse(raw);
  if (kind === "number") return otherNumberEditSchema.safeParse(raw);
  if (kind === "string") return otherStringEditSchema.safeParse(raw);
  return { success: false, error: { issues: [{ message: "This value cannot be edited here." }] } };
}

/**
 * Applies the edits to the source and returns:
 *  values  the rules object to send (source copy + edits; a rule set back to "not set" is removed)
 *  errors  { code: message } for edits that are not valid (those keys keep their source value)
 *  changes [{ code, type: 'added' | 'changed' | 'removed' }]
 */
export function buildRules(source, catalogue, edits) {
  const known = indexCatalogue(catalogue);
  const values = { ...(source || {}) };
  const errors = {};
  const changes = [];
  for (const [code, raw] of Object.entries(edits || {})) {
    const def = known.get(code);
    if (!def && !has(source, code)) continue;
    if (raw === initialRaw(source, code, def)) continue;
    const result = parseEdit(def, source, code, raw);
    if (!result.success) {
      errors[code] = firstMessage(result);
      continue;
    }
    const next = result.data;
    const had = has(source, code);
    if (next === undefined) {
      if (had) {
        delete values[code];
        changes.push({ code, type: "removed" });
      }
    } else if (!had) {
      values[code] = next;
      changes.push({ code, type: "added" });
    } else if (!Object.is(source[code], next)) {
      values[code] = next;
      changes.push({ code, type: "changed" });
    }
  }
  return { values, errors, changes };
}

// Backend refusals are keyed featureAccessRules.<code> or limits.featureAccessRules.<code>.
// Returns { byCode, rest }: `rest` are refusals for a key no control shows, kept for a summary.
export function splitRuleErrors(fieldErrors, names, shownCodes) {
  const byCode = {};
  const rest = [];
  const shown = new Set(shownCodes);
  for (const [key, message] of Object.entries(fieldErrors || {})) {
    const name = names.find((n) => key === n || key.startsWith(`${n}.`));
    if (!name) continue;
    const code = key.slice(name.length + 1);
    if (code && shown.has(code)) byCode[code] = byCode[code] ? `${byCode[code]} ${message}` : message;
    else rest.push({ key, message });
  }
  return { byCode, rest };
}

// Readable text for a stored value, for a published version (not an editor).
export function describeRule(def, value) {
  if (!def) {
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (value === null || value === undefined || value === "") return "None";
    return typeof value === "object" ? jsonText(value) : String(value);
  }
  if (def.kind === "feature") return value === true || value === "true" ? "Yes" : "No";
  if (def.kind === "limit") return value === null || value === undefined || value === "" ? "Unlimited" : String(value);
  return value === null || value === undefined || value === "" ? "Manage" : String(value).replace(/^\w/, (c) => c.toUpperCase());
}

export const changeSummary = (changes) => {
  const n = changes.length;
  return n === 0 ? "No changes" : `${n} change${n === 1 ? "" : "s"}`;
};

// Fields of the version's API usage policy, in the same shape as catalogue rules so one editor serves both.
// Verified against ApiUsagePolicy.java: flat Longs, one Boolean (null means allowed) and two enum strings.
export const API_ENFORCEMENT_MODES = ["NONE", "ALERT_ONLY", "THROTTLE", "BLOCK", "ADMIN_REVIEW"];
export const apiPolicyFields = [
  { code: "liveRateLimitPerMinute", kind: "limit", label: "Live requests per minute", missingKeyMeaning: "not set" },
  { code: "includedMonthlyCalls", kind: "limit", label: "Included live calls per month", missingKeyMeaning: "not set" },
  { code: "testRateLimitPerMinute", kind: "limit", label: "Test requests per minute", missingKeyMeaning: "not set" },
  { code: "testMonthlySafetyCap", kind: "limit", label: "Test calls per month cap", missingKeyMeaning: "not set" },
  { code: "overageBlockSizeCalls", kind: "limit", label: "Overage block size (calls)", description: "Set together with the price per block, or leave both empty for no overage.", missingKeyMeaning: "no overage" },
  { code: "overagePricePerBlock", kind: "limit", label: "Overage price per block (NGN)", missingKeyMeaning: "no overage" },
  { code: "quotaWarningThresholdPercent", kind: "limit", label: "Quota warning notice at (%)", missingKeyMeaning: "platform default (80)" },
  { code: "quotaLimitThresholdPercent", kind: "limit", label: "Quota limit notice at (%)", missingKeyMeaning: "platform default (100)" },
  { code: "liveKeysAllowed", kind: "feature", defaultOn: true, label: "Live API keys allowed", missingKeyMeaning: "allowed" },
  { code: "enforcementMode", kind: "area", allowedValues: API_ENFORCEMENT_MODES, label: "Enforcement mode", missingKeyMeaning: "alert only" },
  { code: "testCapEnforcementMode", kind: "area", allowedValues: API_ENFORCEMENT_MODES, label: "Test cap enforcement mode", missingKeyMeaning: "same as enforcement mode" },
];

// Usage limit names an admin may pick when adding a limit: the catalogue's limit rules (built from the backend's
// entitlement code constants), minus names the version already has. The backend does not validate usageLimits keys
// itself, so the catalogue is the only list of known names; with no catalogue nothing can be added.
export const addableUsageKeys = (catalogue, existingKeys) => {
  const taken = new Set(existingKeys || []);
  return (catalogue || []).filter((def) => def.kind === "limit" && !taken.has(def.code));
};

/**
 * Builds usageLimits from the form rows. A row only counts when its key was in the source or is a known limit name,
 * so a key can never be typed or renamed. `coerce` turns the value text into a typed value.
 */
export function buildUsageLimits(sourceUsage, catalogue, rows, coerce) {
  const allowed = new Set([...Object.keys(sourceUsage || {}), ...(catalogue || []).filter((d) => d.kind === "limit").map((d) => d.code)]);
  return Object.fromEntries((rows || []).filter((row) => allowed.has(row.key)).map((row) => [row.key, coerce(row.value)]));
}
