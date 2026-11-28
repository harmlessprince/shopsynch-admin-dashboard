import { z } from "zod";

// Body for creating the customer bot webhook setting when the server has not seeded it yet
// (POST /v1/admin/settings). Saving an existing setting goes through the platform setting schema.
export const customerTelegramWebhookSettingSchema = z.object({
  key: z.literal("customerTelegramWebhookUrl"),
  label: z.string().min(1),
  description: z.string(),
  value: z.string().trim(),
  valueType: z.literal("STRING"),
  category: z.literal("URL"),
  public: z.literal(false),
});

export function buildCustomerTelegramWebhookSetting(url: string) {
  return customerTelegramWebhookSettingSchema.parse({
    key: "customerTelegramWebhookUrl",
    label: "Customer Telegram Webhook URL",
    description:
      "Public https URL Telegram sends customer shopping bot updates to, ending in /v1/webhooks/telegram/customer/shared. Blank uses the server default.",
    value: url,
    valueType: "STRING",
    category: "URL",
    public: false,
  });
}
