<script setup>
import { computed, ref } from "vue";
import { buildRules, initialRaw, areaOptions, otherCodes, otherKind, isNewRule, jsonText, effectiveToggle, changeSummary } from "~/utils/planRules.js";

// Typed editor for a rules object (plan access levels, or the API usage policy as the same shape of fields).
// It never owns the result: `edits` holds only what was touched and the parent builds the object with buildRules().
const props = defineProps({
  // [{ code, kind: feature | limit | area, label, description, allowedValues, missingKeyMeaning, defaultOn }]
  catalogue: { type: Array, default: () => [] },
  // The rules object of the version this draft starts from (or {}).
  source: { type: Object, default: () => ({}) },
  edits: { type: Object, default: () => ({}) },
  // { code: message } from the backend, shown beside the matching control.
  errors: { type: Object, default: () => ({}) },
  headings: { type: Object, default: () => ({ feature: "Features", limit: "Limits", area: "Dashboard access" }) },
  searchable: { type: Boolean, default: true },
  // Mark catalogue rules the source does not contain.
  markNew: { type: Boolean, default: true },
  idPrefix: { type: String, default: "rule" },
});
const emit = defineEmits(["update:edits"]);

const query = ref("");
const onlyChanged = ref(false);

const built = computed(() => buildRules(props.source, props.catalogue, props.edits));
const changedCodes = computed(() => new Set(built.value.changes.map((c) => c.code)));
const newCodes = computed(() => (props.markNew ? props.catalogue.filter((d) => isNewRule(props.source, d.code)).map((d) => d.code) : []));
const newOpen = computed(() => newCodes.value.filter((code) => !(code in props.edits)).length);

const defOf = (code) => props.catalogue.find((d) => d.code === code);
const current = (code) => (code in props.edits ? props.edits[code] : initialRaw(props.source, code, defOf(code)));
const errorOf = (code) => props.errors[code] || built.value.errors[code] || "";
const isChanged = (code) => changedCodes.value.has(code) || Boolean(built.value.errors[code]);

function setEdit(code, raw) {
  const { [code]: _dropped, ...rest } = props.edits;
  const untouched = raw === initialRaw(props.source, code, defOf(code));
  emit("update:edits", untouched ? rest : { ...rest, [code]: raw });
}
const reset = (code) => setEdit(code, initialRaw(props.source, code, defOf(code)));

const matches = (def) => {
  const q = query.value.trim().toLowerCase();
  if (errorOf(def.code)) return true;
  if (onlyChanged.value && !isChanged(def.code) && !newCodes.value.includes(def.code)) return false;
  if (!q) return true;
  return [def.label, def.code, def.description].some((t) => String(t || "").toLowerCase().includes(q));
};

const groups = computed(() =>
  ["feature", "limit", "area"]
    .map((kind) => {
      const all = props.catalogue.filter((d) => d.kind === kind);
      return { kind, heading: props.headings[kind], total: all.length, rules: all.filter(matches) };
    })
    .filter((g) => g.total),
);
const nothingShown = computed(() => groups.value.every((g) => !g.rules.length));

const others = computed(() => otherCodes(props.source, props.catalogue));
const otherHasError = computed(() => others.value.some((c) => errorOf(c)));

const defaultText = (def) => def.missingKeyMeaning || (def.kind === "feature" ? "not included" : def.kind === "limit" ? "unlimited" : "manage");
const capitalize = (v) => String(v).replace(/^\w/, (c) => c.toUpperCase()).replace(/_/g, " ");
const areaChoices = (def) => {
  const allowed = areaOptions(def);
  const src = props.source?.[def.code];
  const extra = typeof src === "string" && src && !allowed.includes(src) ? [src] : [];
  const saved = initialRaw(props.source, def.code, def);
  const note = (v) => (v === saved ? "saved" : "");
  return [
    { label: `Not set (default: ${defaultText(def)})`, value: "", note: note("") },
    ...[...allowed, ...extra].map((v) => ({ label: capitalize(v), value: v, note: note(v) })),
  ];
};
const toggleOn = (def) => (def.code in props.edits ? props.edits[def.code] : effectiveToggle(def, props.source));
const kindOfOther = (code) => otherKind(props.source[code]);
</script>

<template>
  <div class="space-y-[1.4rem]">
    <!-- Tier 1: what changed, and how to find a rule -->
    <div class="flex flex-wrap items-center justify-between gap-[1rem]">
      <div class="flex flex-wrap items-center gap-[0.8rem]" aria-live="polite">
        <StatusBadge :tone="built.changes.length ? 'warning' : 'neutral'" :label="changeSummary(built.changes)" />
        <StatusBadge v-if="newOpen" tone="info" :label="`${newOpen} new, not set yet`" />
      </div>
      <label class="flex items-center gap-[0.6rem] text-[1.3rem] text-slate-700">
        <!-- TODO: replace with a shared checkbox component if one is added; none exists in components/ today. -->
        <input v-model="onlyChanged" type="checkbox" class="h-[1.6rem] w-[1.6rem] accent-primary"> Only new and changed
      </label>
    </div>
    <AppInput v-if="searchable" v-model="query" :name="`${idPrefix}-search`" placeholder="Search by name, code or description" />

    <!-- Tier 2: grouped controls -->
    <section v-for="group in groups" :key="group.kind" class="space-y-[0.8rem]">
      <h5 class="text-[1.2rem] font-[700] uppercase tracking-wide text-slate-500">{{ group.heading }} <span class="font-[400] normal-case">({{ group.rules.length }}<template v-if="group.rules.length !== group.total"> of {{ group.total }}</template>)</span></h5>
      <div class="space-y-[1rem]">
        <div
          v-for="def in group.rules"
          :key="def.code"
          class="flex flex-col gap-[0.8rem] rounded-[8px] border p-[1.2rem] md:flex-row md:items-start md:justify-between md:gap-[2rem]"
          :class="errorOf(def.code) ? 'border-[#B42318]' : isChanged(def.code) ? 'border-primary bg-slate-50' : 'border-slate-200'"
        >
          <div class="md:w-[45%] md:shrink-0">
            <div class="flex flex-wrap items-center gap-[0.6rem]">
              <span class="font-[700] text-slate-800">{{ def.label || def.code }}</span>
              <StatusBadge v-if="markNew && isNewRule(source, def.code)" tone="info" label="New" />
              <StatusBadge v-if="isChanged(def.code)" tone="warning" label="Changed" />
            </div>
            <code class="text-[1.1rem] text-slate-400">{{ def.code }}</code>
            <p v-if="def.description" class="mt-[0.2rem] text-[1.2rem] text-slate-500">{{ def.description }}</p>
          </div>

          <div class="min-w-0 space-y-[0.4rem] md:flex-1">
            <label v-if="def.kind === 'feature'" class="flex items-center gap-[0.8rem] font-[600] text-slate-700">
              <input
                type="checkbox"
                role="switch"
                class="h-[1.8rem] w-[1.8rem] accent-primary"
                :checked="toggleOn(def)"
                :aria-label="def.label || def.code"
                :aria-invalid="Boolean(errorOf(def.code))"
                @change="setEdit(def.code, $event.target.checked)"
              >
              {{ toggleOn(def) ? "On" : "Off" }}
            </label>
            <AppInput
              v-else-if="def.kind === 'limit'"
              :model-value="current(def.code)"
              type="number"
              :name="`${idPrefix}-${def.code}`"
              placeholder="Empty = no cap"
              :error="errorOf(def.code)"
              @update:model-value="setEdit(def.code, $event)"
            />
            <RadioChipGroup
              v-else
              :model-value="current(def.code)"
              :options="areaChoices(def)"
              :label="def.label || def.code"
              :error="errorOf(def.code)"
              @update:model-value="setEdit(def.code, $event)"
            />
            <p class="text-[1.1rem] text-slate-400">
              Default when not set: {{ defaultText(def) }}<template v-if="def.kind === 'limit'">. 0 means none allowed.</template>
            </p>
            <p v-if="def.kind === 'feature' && errorOf(def.code)" class="text-[1.2rem] font-[600] text-[#B42318]" data-form-error tabindex="-1">{{ errorOf(def.code) }}</p>
            <button v-if="isChanged(def.code)" type="button" class="text-[1.2rem] text-slate-500 underline hover:text-slate-800" @click="reset(def.code)">
              Undo change
            </button>
          </div>
        </div>
      </div>
    </section>
    <p v-if="catalogue.length && nothingShown" class="text-slate-400">No rule matches that search.</p>
    <p v-if="!catalogue.length && !others.length" class="text-slate-400">No rules to show.</p>

    <!-- Tier 3: keys the catalogue does not describe, kept as they are -->
    <details v-if="others.length" class="rounded-[8px] border border-slate-200 p-[1.2rem]" :open="otherHasError">
      <summary class="cursor-pointer font-[700] text-slate-700">Other rules ({{ others.length }})</summary>
      <p class="mt-[0.6rem] text-[1.2rem] text-slate-500">These are not in the rule catalogue. They are saved unchanged unless you edit them here.</p>
      <div class="mt-[1rem] space-y-[1rem]">
        <div v-for="code in others" :key="code" class="space-y-[0.4rem] rounded-[8px] border border-slate-200 p-[1.2rem]" :class="errorOf(code) ? 'border-[#B42318]' : ''">
          <div class="flex flex-wrap items-center gap-[0.6rem]">
            <code class="font-[600] text-slate-800">{{ code }}</code>
            <StatusBadge v-if="isChanged(code)" tone="warning" label="Changed" />
          </div>
          <label v-if="kindOfOther(code) === 'boolean'" class="flex items-center gap-[0.8rem] font-[600] text-slate-700">
            <input type="checkbox" role="switch" class="h-[1.8rem] w-[1.8rem] accent-primary" :checked="current(code)" :aria-label="code" @change="setEdit(code, $event.target.checked)">
            {{ current(code) ? "On" : "Off" }}
          </label>
          <AppInput
            v-else-if="kindOfOther(code) === 'number'"
            :model-value="current(code)"
            type="number"
            allow-decimal
            :name="`${idPrefix}-other-${code}`"
            :error="errorOf(code)"
            @update:model-value="setEdit(code, $event)"
          />
          <AppInput
            v-else-if="kindOfOther(code) === 'string'"
            :model-value="current(code)"
            :name="`${idPrefix}-other-${code}`"
            :error="errorOf(code)"
            @update:model-value="setEdit(code, $event)"
          />
          <AppInput v-else :model-value="jsonText(source[code])" readonly :name="`${idPrefix}-other-${code}`" hint="Read-only. Saved unchanged." :error="errorOf(code)" />
          <p v-if="kindOfOther(code) === 'boolean' && errorOf(code)" class="text-[1.2rem] font-[600] text-[#B42318]">{{ errorOf(code) }}</p>
          <button v-if="isChanged(code)" type="button" class="text-[1.2rem] text-slate-500 underline hover:text-slate-800" @click="reset(code)">Undo change</button>
        </div>
      </div>
    </details>
  </div>
</template>
