<script setup>
import { placeholderNumbers, whatsappTemplateCategories } from "~/schemas/whatsappTemplate.schema";

// Creating a template submits it to Meta for review. It sends nothing to anyone.
const emit = defineEmits(["close"]);

const store = useAdminWhatsAppTemplatesStore();

const name = ref("");
const category = ref("UTILITY");
const language = ref("");
const body = ref("");
const examples = ref([]);

const categoryOptions = whatsappTemplateCategories.map((value) => ({ value, label: value.charAt(0) + value.slice(1).toLowerCase() }));
const placeholders = computed(() => placeholderNumbers(body.value));

// One example per placeholder, kept in step with the text as it is typed.
watch(
  () => placeholders.value.length,
  (count) => {
    examples.value = Array.from({ length: count }, (_, index) => examples.value[index] ?? "");
  },
);

onMounted(() => store.clearFormErrors());

async function submit() {
  const ok = await store.createTemplate({
    name: name.value,
    category: category.value,
    language: language.value,
    body: body.value,
    examples: examples.value,
  });
  if (ok) emit("close");
}

function close() {
  if (!store.saving) emit("close");
}
</script>

<template>
  <div class="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-[1.6rem]" role="dialog" aria-modal="true">
    <form
      class="max-h-[90vh] w-full max-w-[56rem] overflow-y-auto rounded-[12px] border border-slate-200 bg-white p-[2.4rem] shadow-xl"
      @submit.prevent="submit"
    >
      <h3 class="text-[1.8rem] font-[700] text-slate-900">Create a WhatsApp template</h3>
      <p class="mt-[0.8rem] text-[1.4rem] leading-relaxed text-slate-600">
        The template is sent to Meta for review. It shows as pending until Meta decides, and nothing is sent to anyone.
      </p>

      <div class="mt-[1.6rem] flex flex-col gap-[1.6rem]">
        <AppInput
          v-model="name"
          label="Name"
          placeholder="app_review_demo"
          hint="Lower case letters, digits and underscores only."
          :error="store.fieldErrors.name"
        />

        <div class="grid grid-cols-2 gap-[1.2rem]">
          <BaseSelectInput v-model="category" label="Category" :options="categoryOptions" :error="store.fieldErrors.category" />
          <AppInput
            v-model="language"
            label="Language (optional)"
            placeholder="en"
            hint="Blank uses the platform's template language."
            :error="store.fieldErrors.language"
          />
        </div>

        <BaseTextArea
          v-model="body"
          label="Text"
          placeholder="Your order {{1}} from {{2}} is confirmed. Thank you."
          :rows="4"
          :maxlength="1024"
          :error="store.fieldErrors.body"
        />

        <div v-if="placeholders.length" class="flex flex-col gap-[1.2rem] rounded-[8px] bg-slate-50 p-[1.6rem]">
          <p class="text-[1.4rem] font-[600] text-slate-800">An example for each placeholder</p>
          <p class="text-[1.3rem] text-slate-600">Meta uses these to review the template. Use realistic values.</p>
          <AppInput
            v-for="(number, index) in placeholders"
            :key="number"
            v-model="examples[index]"
            :label="`Example for {{${number}}}`"
            :error="store.fieldErrors[`examples[${index}]`]"
          />
        </div>
        <p v-if="store.fieldErrors.examples" class="text-[1.3rem] font-[600] text-[#B42318]" role="alert">{{ store.fieldErrors.examples }}</p>
      </div>

      <p v-if="store.formError" class="mt-[1.2rem] rounded-[8px] bg-[#FFBFBF] p-[1.2rem] text-[1.3rem] font-[600] text-[#B42318]" role="alert">
        {{ store.formError }}
      </p>

      <div class="mt-[2.4rem] flex justify-end gap-[1.2rem]">
        <BaseButton radius="8px" variant="outline" :disabled="store.saving" @click="close">Cancel</BaseButton>
        <BaseButton radius="8px" bold type="submit" variant="primary" :loading="store.saving">Submit for review</BaseButton>
      </div>
    </form>
  </div>
</template>
