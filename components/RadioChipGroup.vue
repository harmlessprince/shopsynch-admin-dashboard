<script setup>
import { useId } from "vue";

// A small radio group drawn as chips, so every choice is visible. Native radios keep keyboard and screen reader use.
defineProps({
  modelValue: { type: String, default: "" },
  // [{ label, value, note? }] where note is a short tag such as "Saved"
  options: { type: Array, required: true },
  label: { type: String, default: "" },
  error: { type: String, default: "" },
});
defineEmits(["update:modelValue"]);
const name = useId();
</script>

<template>
  <fieldset class="min-w-0">
    <legend v-if="label" class="sr-only">{{ label }}</legend>
    <div class="flex flex-wrap gap-[0.6rem]">
      <label
        v-for="option in options"
        :key="option.value"
        class="cursor-pointer rounded-[8px] border px-[1.2rem] py-[0.6rem] text-[1.3rem] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary"
        :class="String(modelValue) === String(option.value) ? 'border-primary bg-slate-100 font-[700] text-slate-900 ring-1 ring-primary' : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400'"
      >
        <input
          type="radio"
          class="sr-only"
          :name="name"
          :value="option.value"
          :checked="String(modelValue) === String(option.value)"
          :aria-invalid="Boolean(error)"
          @change="$emit('update:modelValue', option.value)"
        >
        {{ option.label }}<span v-if="option.note" class="ml-[0.4rem] text-[1.1rem] font-[400] text-slate-500">({{ option.note }})</span>
      </label>
    </div>
    <p v-if="error" class="mt-[0.4rem] text-[1.2rem] font-[600] text-[#B42318]" data-form-error tabindex="-1">{{ error }}</p>
  </fieldset>
</template>
