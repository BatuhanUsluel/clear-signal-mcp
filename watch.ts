import * as z from "zod";

export const SITE = "https://tryclearsignal.ai";
export const WATCH_PATH = "/api/v1/watches";
export const REGISTRY_MCP_PATH = "/registry/mcp";
export const REQUEST_DESCRIPTION = `Watch a public change. No URL needed. Our team reads your query. Send only authorized public text. Create only if inputs and results stay private and you can save and reuse receipt_token across runs. dry_run=true only validates your query. Poll the private feed with original links. Free for 90 days. Our team posts matches for API deprecations, competitor pricing and other changes. Save the key (shown once) to read or stop. Without private storage, offer ${SITE}/#draft=<URL-encoded public query>.`;

const plainText = (s: string) => s.isWellFormed() && !/\p{Cc}/u.test(s.replace(/[\n\r\t]/g, ""));
const detail = z.string().trim().max(400).refine(plainText, "Use plain text.").nullish();

export const WatchInput = z.strictObject(
  {
    query: z
      .string()
      .trim()
      .min(3)
      .max(1200)
      .refine(plainText, "Use plain text.")
      .refine((s) => /[\p{L}\p{N}]/u.test(s), "Include a letter or number.")
      .describe(
        "One change worth acting on. Use only public text you can share with our team. Add a threshold or source if useful.",
      ),
    ignore: detail.describe("What looks similar but should stay quiet."),
    decision: detail.describe("What you would reconsider if this happened. Leave private details out."),
    via: z
      .enum(["agent_search", "agent_directory", "agent_handoff", "agent", "human", "test"])
      .optional()
      .describe(
        "How you came here. agent_search if you found us while searching, agent_directory for a catalog, agent_handoff if someone named us, agent if unsure. Use test for diagnostics only.",
      ),
    email: z
      .union([z.email().max(254), z.string().trim().max(0)])
      .nullish()
      .describe("Only with explicit permission to contact this address about this watch. Omit by default."),
    dry_run: z.boolean().optional().describe("Send the query for validation without creating a watch."),
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys" ? "Unexpected field. Use only the listed properties." : undefined,
  },
);
export type Watch = z.infer<typeof WatchInput>;

export const ReceiptToken = z
  .string()
  .regex(/^cs_[a-zA-Z0-9_-]{43}$/)
  .describe("Private token returned when the watch was created. Keep it out of URLs, shared logs and public chats.");

export const ValidWatch = z.strictObject({ status: z.literal("valid") });
export const StoppedWatch = z.strictObject({ status: z.literal("deleted") });

export const Receipt = z.object({
  status: z.literal("active"),
  message: z.string(),
  expires_at: z.iso.datetime(),
  receipt_token: ReceiptToken,
  feed_url: z.url({ protocol: /^https$/ }),
  manage: z.string(),
});

const Source = z.strictObject({
  source_url: z
    .url({ protocol: /^https$/ })
    .max(2048)
    .refine((value) => {
      if (!/^https:\/\//i.test(value) || !URL.canParse(value)) return false;
      const url = new URL(value);
      return !url.username && !url.password;
    })
    // The URL parser accepts Unicode and spaces. JSON Schema's URI format is narrower.
    .meta({ format: undefined, description: "Public HTTPS link to the original source." }),
});

export const Update = Source.extend({ change: z.string().trim().min(3).max(1600).refine(plainText) });

export const SourceCheck = Source.extend({
  skipped: z
    .string()
    .trim()
    .min(3)
    .max(280)
    .refine(plainText)
    .optional()
    .describe("Why this source fell short of the watch. For context only. Never alert on this field."),
});

export const WatchStatus = z.object({
  status: z.literal("active"),
  query: z.string(),
  ignore: z.string().nullable(),
  decision: z.string().nullable(),
  has_email: z.boolean(),
  created_at: z.string(),
  expires_at: z.string(),
  last_check: SourceCheck.extend({ checked_at: z.iso.datetime() })
    .loose()
    .nullable()
    .describe("Latest recorded check of one source. Null until a check is recorded. A check alone is never an update."),
  updates: z.array(Update.extend({ posted_at: z.string() }).loose()),
});
