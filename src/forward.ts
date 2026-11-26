/**
 * tarbrief core: a forwarding client for the hosted
 * eDiscovery Decoder news and TAR calculator MCP server.
 *
 * Nothing is computed or fetched locally beyond the
 * tool list. tools/list is answered from the literal
 * definitions below, which reproduce a live capture of
 * the upstream server word for word (name, title,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to
 * https://mcp.ediscoverydecoder.com/mcp
 * and may be replaced with the TARBRIEF_MCP_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the upstream remote and the endpoint
 * answers keyless, so no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures -- an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out -- become an isError result
 * whose text begins with `tarbrief error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://mcp.ediscoverydecoder.com/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/ediscovery-tools.json; generated        */
/* programmatically by parsing and re-serialising the fixture JSON,    */
/* never retyped). The 15 captured tools are built.                    */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "description": "Health check: confirm the eDiscovery Decoder News/Calc MCP server is reachable before a demo or when troubleshooting a connection. Returns server name and version. No inputs.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "properties": {},
      "type": "object"
    },
    "name": "ping",
    "title": "Ping"
  },
  {
    "description": "List the full eDiscovery Decoder MCP surface — every tool, prompt, and resource, plus the suggested demo flow and safety boundaries — with an example prompt for each. Call this first when you are unsure which tool fits the user's question, or when tool-search shows only a partial list.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "properties": {},
      "type": "object"
    },
    "name": "list_capabilities",
    "title": "List eDiscovery Decoder MCP Capabilities"
  },
  {
    "description": "Return a short, human-readable walkthrough for testing this server: the endpoint, the tool/prompt/resource names, and ready-to-paste sample prompts. Use to give someone a guided demo. For the full machine-readable capability catalog, use list_capabilities instead.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "properties": {},
      "type": "object"
    },
    "name": "get_demo_guide",
    "title": "Get eDiscovery Decoder MCP Demo Guide"
  },
  {
    "description": "Fetch the JSON behind a supported edd:// resource — the demo guide, TAR learning path, glossary, or news (latest / brief / by-date). Use when you want resource content but the client cannot read MCP resources directly, e.g. to pull glossary definitions or the news brief as a normal tool result.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "additionalProperties": false,
      "properties": {
        "uri": {
          "description": "URI of the edd:// resource to fetch",
          "pattern": "^edd:\\/\\/(?:mcp\\/demo-guide|resources\\/tar-learning-path|glossary\\/core|news\\/latest|news\\/brief|news\\/\\d{4}-\\d{2}-\\d{2})$",
          "type": "string"
        }
      },
      "required": [
        "uri"
      ],
      "type": "object"
    },
    "name": "get_resource_content",
    "title": "Get MCP Resource Content"
  },
  {
    "description": "Return the rendered text of one of this server's guided prompts (mcp-demo-tour, tar-matter-kickoff, weekly-digest). Use when the client can call tools but cannot open MCP prompts directly, or when you want to inspect a prompt's wording before using it.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "additionalProperties": false,
      "properties": {
        "audience": {
          "description": "Audience the prompt is rendered for",
          "minLength": 1,
          "type": "string"
        },
        "matter_description": {
          "description": "Description of the matter the prompt is about",
          "minLength": 1,
          "type": "string"
        },
        "prompt_name": {
          "description": "Name of the guided prompt to render",
          "enum": [
            "mcp-demo-tour",
            "tar-matter-kickoff",
            "weekly-digest"
          ],
          "type": "string"
        },
        "week_start": {
          "description": "Start date of the week the prompt covers",
          "pattern": "^\\d{4}-\\d{2}-\\d{2}$",
          "type": "string"
        }
      },
      "required": [
        "prompt_name"
      ],
      "type": "object"
    },
    "name": "get_prompt_template",
    "title": "Get MCP Prompt Template"
  },
  {
    "description": "Find recent eDiscovery / legal-AI / TAR news by topic, tag, or date range. Use when the user asks what's new or recent in eDiscovery, wants stories on a subject, or asks about a time window. For a ready-made top-stories roundup instead, use get_news_brief.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "additionalProperties": false,
      "properties": {
        "date_from": {
          "description": "Start of the date range (inclusive)",
          "pattern": "^\\d{4}-\\d{2}-\\d{2}$",
          "type": "string"
        },
        "date_to": {
          "description": "End of the date range (inclusive)",
          "$ref": "#/properties/date_from"
        },
        "limit": {
          "description": "Maximum number of results to return",
          "default": 10,
          "maximum": 50,
          "minimum": 1,
          "type": "integer"
        },
        "query": {
          "description": "Search text to match against the news index",
          "minLength": 1,
          "type": "string"
        },
        "tags": {
          "description": "Tags to filter the news by",
          "items": {
            "minLength": 1,
            "type": "string"
          },
          "type": "array"
        }
      },
      "type": "object"
    },
    "name": "search_news",
    "title": "Search eDiscovery News"
  },
  {
    "description": "Get the current eDiscovery Decoder news brief: top stories plus a Week in Review breakdown, returned both as structured data and as display-ready Markdown (formatted_brief) with a 'why it matters' line per story. Use when the user wants a roundup or summary of current eDiscovery AI news rather than a keyword search.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "additionalProperties": false,
      "properties": {
        "current_limit": {
          "description": "Maximum number of top stories to return",
          "default": 7,
          "maximum": 20,
          "minimum": 1,
          "type": "integer"
        },
        "week_limit": {
          "description": "Maximum number of Week in Review stories to return",
          "default": 3,
          "maximum": 10,
          "minimum": 1,
          "type": "integer"
        }
      },
      "type": "object"
    },
    "name": "get_news_brief",
    "title": "Get eDiscovery News Brief"
  },
  {
    "description": "Score a coded sample when you have a full confusion matrix (true/false positives and negatives) — e.g. comparing a TAR model's calls against a reviewer's. Returns recall, precision, F1, accuracy, and in-sample elusion. Use calculate_control_set_recall if you only have relevant-found vs relevant-missed; calculate_elusion for a discard/null-set sample. Aggregate counts only; not legal advice.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "additionalProperties": false,
      "properties": {
        "false_negatives": {
          "description": "False negatives in the coded sample",
          "minimum": 0,
          "type": "integer"
        },
        "false_positives": {
          "description": "False positives in the coded sample",
          "minimum": 0,
          "type": "integer"
        },
        "true_negatives": {
          "description": "True negatives in the coded sample",
          "minimum": 0,
          "type": "integer"
        },
        "true_positives": {
          "description": "True positives in the coded sample",
          "minimum": 0,
          "type": "integer"
        }
      },
      "required": [
        "true_positives",
        "false_positives",
        "false_negatives",
        "true_negatives"
      ],
      "type": "object"
    },
    "name": "calculate_review_metrics",
    "title": "Calculate Review Metrics"
  },
  {
    "description": "Estimate how much responsive/relevant material may remain in a set you chose NOT to review (the discard, null, or 'elusion' set). Use when a random sample of that excluded set has been coded — e.g. 'we sampled 400 culled docs and found 2 relevant.' Returns the elusion rate and a Wilson confidence interval. For an overall recall % from the same sample, use calculate_tar_recall_estimate. Aggregate counts only; not legal advice.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "additionalProperties": false,
      "properties": {
        "confidence_level": {
          "description": "Confidence level for the estimate, such as 0.95",
          "default": 0.95,
          "exclusiveMaximum": 1,
          "exclusiveMinimum": 0,
          "type": "number"
        },
        "relevant_found_in_sample": {
          "description": "Relevant documents found in the elusion sample",
          "minimum": 0,
          "type": "integer"
        },
        "sample_size": {
          "description": "Size of the random sample",
          "exclusiveMinimum": 0,
          "type": "integer"
        }
      },
      "required": [
        "relevant_found_in_sample",
        "sample_size"
      ],
      "type": "object"
    },
    "name": "calculate_elusion",
    "title": "Calculate Elusion"
  },
  {
    "description": "Work out how many documents to randomly sample to estimate a proportion (e.g. richness or elusion) at a target confidence level and margin of error, with finite-population correction. Use when planning a sample before review — 'how big a sample do we need?' Aggregate inputs only; not legal advice.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "additionalProperties": false,
      "properties": {
        "confidence_level": {
          "description": "Confidence level for the estimate, such as 0.95",
          "default": 0.95,
          "exclusiveMaximum": 1,
          "exclusiveMinimum": 0,
          "type": "number"
        },
        "estimated_prevalence": {
          "description": "Estimated prevalence (richness) of the population",
          "default": 0.5,
          "maximum": 1,
          "minimum": 0,
          "type": "number"
        },
        "margin_of_error": {
          "description": "Target margin of error",
          "exclusiveMaximum": 1,
          "exclusiveMinimum": 0,
          "type": "number"
        },
        "population_size": {
          "description": "Size of the population being sampled",
          "exclusiveMinimum": 0,
          "type": "integer"
        }
      },
      "required": [
        "population_size",
        "margin_of_error"
      ],
      "type": "object"
    },
    "name": "calculate_sample_size",
    "title": "Calculate Sample Size"
  },
  {
    "description": "Estimate overall TAR recall and how many responsive docs were missed, by combining the responsive count already found with an elusion sample of the excluded set. Use when the user wants a recall % for the whole workflow, not just the elusion rate. For only the elusion rate and its interval, use calculate_elusion. Aggregate counts only; not legal advice.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "additionalProperties": false,
      "properties": {
        "confidence_level": {
          "description": "Confidence level for the estimate, such as 0.95",
          "default": 0.95,
          "exclusiveMaximum": 1,
          "exclusiveMinimum": 0,
          "type": "number"
        },
        "elusion_responsive_hits": {
          "description": "Responsive documents found in the elusion sample",
          "minimum": 0,
          "type": "integer"
        },
        "elusion_sample_size": {
          "description": "Size of the elusion sample",
          "exclusiveMinimum": 0,
          "type": "integer"
        },
        "excluded_population_size": {
          "description": "Size of the excluded (unreviewed) population",
          "minimum": 0,
          "type": "integer"
        },
        "responsive_found": {
          "description": "Responsive documents found in the reviewed set",
          "minimum": 0,
          "type": "integer"
        }
      },
      "required": [
        "responsive_found",
        "excluded_population_size",
        "elusion_responsive_hits",
        "elusion_sample_size"
      ],
      "type": "object"
    },
    "name": "calculate_tar_recall_estimate",
    "title": "Calculate TAR Recall Estimate"
  },
  {
    "description": "Estimate how rich or prevalent a population is — the share that is responsive/relevant/positive — from positive hits in a random sample, with a Wilson confidence interval. Use for 'what % of this set is relevant?' or to size review scope and cost expectations. Aggregate counts only; not legal advice.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "additionalProperties": false,
      "properties": {
        "confidence_level": {
          "description": "Confidence level for the estimate, such as 0.95",
          "default": 0.95,
          "exclusiveMaximum": 1,
          "exclusiveMinimum": 0,
          "type": "number"
        },
        "population_size": {
          "description": "Size of the population being sampled",
          "exclusiveMinimum": 0,
          "type": "integer"
        },
        "positive_hits": {
          "description": "Positive (relevant) hits in the sample",
          "minimum": 0,
          "type": "integer"
        },
        "sample_size": {
          "description": "Size of the random sample",
          "exclusiveMinimum": 0,
          "type": "integer"
        }
      },
      "required": [
        "positive_hits",
        "sample_size"
      ],
      "type": "object"
    },
    "name": "calculate_prevalence_richness",
    "title": "Calculate Prevalence Or Richness"
  },
  {
    "description": "Calculate recall against a known control set: the share of documents already confirmed relevant that the workflow found, with a Wilson confidence interval. Use when you have relevant-found and relevant-missed counts from a fixed reference set. For recall from a confusion matrix use calculate_review_metrics; from a discard-set sample use calculate_tar_recall_estimate. Aggregate counts only; not legal advice.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "additionalProperties": false,
      "properties": {
        "confidence_level": {
          "description": "Confidence level for the estimate, such as 0.95",
          "default": 0.95,
          "exclusiveMaximum": 1,
          "exclusiveMinimum": 0,
          "type": "number"
        },
        "relevant_found": {
          "description": "Known relevant documents found in the control set",
          "minimum": 0,
          "type": "integer"
        },
        "relevant_missed": {
          "description": "Known relevant documents missed in the control set",
          "minimum": 0,
          "type": "integer"
        }
      },
      "required": [
        "relevant_found",
        "relevant_missed"
      ],
      "type": "object"
    },
    "name": "calculate_control_set_recall",
    "title": "Calculate Control Set Recall"
  },
  {
    "description": "Compare candidate TAR score or rank cutoffs side by side: for each cutoff, how many docs sit above it, its share of the scored set, and (if responsive counts are given) an estimated precision. Use when deciding where to draw the review/cull line. Aggregate counts only; not legal advice.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "additionalProperties": false,
      "properties": {
        "cutoffs": {
          "description": "Candidate TAR cutoffs to compare",
          "items": {
            "additionalProperties": false,
            "properties": {
              "cutoff": {
                "type": "number"
              },
              "document_count": {
                "minimum": 0,
                "type": "integer"
              },
              "label": {
                "minLength": 1,
                "type": "string"
              },
              "responsive_count": {
                "minimum": 0,
                "type": "integer"
              }
            },
            "required": [
              "cutoff",
              "document_count"
            ],
            "type": "object"
          },
          "minItems": 1,
          "type": "array"
        },
        "scored_document_count": {
          "description": "Number of scored documents the cutoffs apply to",
          "exclusiveMinimum": 0,
          "type": "integer"
        }
      },
      "required": [
        "scored_document_count",
        "cutoffs"
      ],
      "type": "object"
    },
    "name": "compare_tar_cutoffs",
    "title": "Compare TAR Cutoffs"
  },
  {
    "description": "QC a TAR validation sampling plan: check whether it has the documented elements needed for a defensibility discussion (population, sample size, confidence level, sampling frame/method, randomization, etc.) and flag what is missing or inconsistent. Use to sanity-check a sampling protocol before relying on it. Reviews metadata only — not a legal sufficiency opinion.",
    "inputSchema": {
      "$schema": "http://json-schema.org/draft-07/schema#",
      "additionalProperties": false,
      "properties": {
        "confidence_level": {
          "description": "Confidence level for the estimate, such as 0.95",
          "default": 0.95,
          "exclusiveMaximum": 1,
          "exclusiveMinimum": 0,
          "type": "number"
        },
        "excluded_population_size": {
          "description": "Size of the excluded (unreviewed) population",
          "type": "integer"
        },
        "generated_at": {
          "description": "When the sampling plan was generated",
          "minLength": 1,
          "type": "string"
        },
        "margin_of_error": {
          "description": "Target margin of error",
          "exclusiveMaximum": 1,
          "exclusiveMinimum": 0,
          "type": "number"
        },
        "population_size": {
          "description": "Size of the population being sampled",
          "type": "integer"
        },
        "random_seed": {
          "description": "Random seed used for the sample draw",
          "minLength": 1,
          "type": "string"
        },
        "sample_size": {
          "description": "Size of the random sample",
          "type": "integer"
        },
        "sampling_frame": {
          "description": "Sampling frame the plan draws from",
          "minLength": 1,
          "type": "string"
        },
        "sampling_method": {
          "description": "Sampling method used by the plan",
          "minLength": 1,
          "type": "string"
        }
      },
      "required": [
        "population_size",
        "sample_size"
      ],
      "type": "object"
    },
    "name": "validate_sample_design",
    "title": "Validate Sample Design"
  }
];
export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured built surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `tarbrief error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class TarbriefClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).TARBRIEF_MCP_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the upstream
    // remote: no Authorization header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "tarbrief", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: args ?? {} },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): TarbriefClient {
  return new TarbriefClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new TarbriefClient(deps).callTool(name, args);
}
