# BUILD REPORT — tarbrief

Clean-room rebuild of `com.ediscoverydecoder/mcp` v0.1.0
(remote-only MCP server at
`https://mcp.ediscoverydecoder.com/mcp`), built 2026-10-28
as a forwarding client. Package: `@reneturcios/tarbrief`
0.1.0, registry name `io.github.CloudCorpRecords/tarbrief`.

## Surface built

Full surface: **15 of 15 captured tools built**, none omitted.

| Tool | Required fields as served |
|------|---------------------------|
| `ping` | — (none) |
| `list_capabilities` | — (none) |
| `get_demo_guide` | — (none) |
| `get_resource_content` | `uri` |
| `get_prompt_template` | `prompt_name` |
| `search_news` | — (none) |
| `get_news_brief` | — (none) |
| `calculate_review_metrics` | `true_positives`, `false_positives`, `false_negatives`, `true_negatives` |
| `calculate_elusion` | `relevant_found_in_sample`, `sample_size` |
| `calculate_sample_size` | `population_size`, `margin_of_error` |
| `calculate_tar_recall_estimate` | `responsive_found`, `excluded_population_size`, `elusion_responsive_hits`, `elusion_sample_size` |
| `calculate_prevalence_richness` | `positive_hits`, `sample_size` |
| `calculate_control_set_recall` | `relevant_found`, `relevant_missed` |
| `compare_tar_cutoffs` | `scored_document_count`, `cutoffs` |
| `validate_sample_design` | `population_size`, `sample_size` |

Every served tool carries exactly the keys `name`, `title`,
`description`, `inputSchema`, exactly as captured — the
capture's `title` keys are served verbatim. The tool literals
were generated programmatically from
`harness/fixtures/ediscovery-tools.json` by the script at
`/tmp/b51-tarbrief-scratch/gen.py` (parse + re-serialise with
sorted keys; the generator's round-trip assertion confirmed
the emitted literal parses back to the fixture's tool
objects) — never retyped — and the registration-integrity
test suite plus the parity harness confirmed the served
literals deep-equal the fixture's tool objects. Tools are
registered via the MCP SDK low-level Server API
(`ListToolsRequestSchema` / `CallToolRequestSchema`
handlers), not McpServer+zod.

## Fixture conflicts

**None.** The spec and the fixture agree on all 15 tool
names, their required-field lists (including the seven
tools with no required key), and the presence of `title`
keys on every tool.

## Labelled reconstructions (from the spec's Wire section)

- Upstream endpoint pinned:
  `https://mcp.ediscoverydecoder.com/mcp`.
- Env override `TARBRIEF_MCP_URL` — labelled reconstruction.
- The registry record declares NO headers on the remote and
  the endpoint answers keyless: no auth header is ever sent.
  Tests assert that no `Authorization` header is sent under
  any environment — including with key-like env vars
  (`TARBRIEF_API_KEY`, `API_KEY`, `AUTHORIZATION`) set — and
  that no `X-API-Key` header is ever sent; upstream requests
  carry only `Content-Type`, `Accept` and, when issued,
  `Mcp-Session-Id`.
- Error rendering `tarbrief error:` text for upstream
  failures — labelled reconstruction.
- Upstream results pass through verbatim, including
  `structuredContent`, `isError` and extra fields. tools/call
  is forwarded as streamable-HTTP JSON-RPC: initialize
  (protocolVersion `2025-03-26`) → notifications/initialized
  → tools/call, honouring `Mcp-Session-Id` when issued;
  plain-JSON and SSE replies are both parsed. The forwarding
  core takes an injectable fetch; tests stub the upstream —
  no live network calls in tests.

## Deviations

**None** in surface or code. One test-authoring note: an
initial assertion in the suite expected the
`get_resource_content` `uri` pattern to match a plain
`/^edd:/` regex; the captured pattern string itself carries
escaped slashes, so the assertion was corrected to a
prefix/substring check. The served literal was never
changed — the deep-equal fixture test and the parity
harness both pass on it verbatim.

## Lockfile

- Route: **Route 3 (offline)** succeeded on the first try:
  `npm install --package-lock-only --ignore-scripts
  --offline`, generated clean in the build dir with no
  `node_modules` and no pre-existing lockfile.
- Parses as JSON; `name` == `@reneturcios/tarbrief`.
- Package entries: **128**.
- sha256: `180f7b98e94b9ab443c12f5d20e51b9afe4ff945c0570b74a20bdf6b0e8e097c`
  (re-verified unchanged after the subsequent full
  `npm install`).

## server.json

- Description exactly: "eDiscovery news briefs and TAR calculators: recall, elusion, sample size, richness, cutoffs." —
  **92 characters** (verified programmatically from the
  file, matching the spec's measured count).
- npm package entry carries `"version": "0.1.0"`; the OCI
  entry (`ghcr.io/cloudcorprecords/tarbrief:0.1.0`) carries
  **no** `version` field. Both entries carry
  packageArguments `[{type: positional, value: mcp}]` and
  transport stdio. Dockerfile (node:20-alpine, both stages)
  carries the label
  `io.modelcontextprotocol.server.name="io.github.CloudCorpRecords/tarbrief"`.
  Container workflow `IMAGE` is
  `ghcr.io/cloudcorprecords/tarbrief` and its smoke test
  asserts the server name `tarbrief`.

## Verification (all run 2026-10-28)

1. `tsc --noEmit` → exit 0.
2. `npm run build` → exit 0; real `dist/` produced (cli,
   forward, index, mcp, types — .js, .d.ts, .js.map each).
3. `node dist/cli.js --version` → `0.1.0`.
4. Tests (`npm test`, fake-fetch only) → **59 tests, 59
   pass, 0 fail** (registration-integrity suite deep-equals
   the served tools/list against the fixture's 15 tools,
   including title keys, required-key exactness, the
   draft-07 `$schema` markers, `additionalProperties`
   placement, and captured nested schema shapes, plus
   session handling/reuse, env override, the
   no-Authorization / no-X-API-Key assertions under any
   environment, verbatim argument forwarding for all 15
   tools and result pass-through including
   structuredContent and upstream isError, SSE parsing,
   error rendering for both the JSON-RPC-error and
   transport-failure paths, MCP-layer validation, and CLI
   behaviour including a working subcommand for each of
   the 15 tools against a local stub server).
5. Parity: `python3 /home/hatch/workspace/mcp-rebuild-100/harness/parity.py --original /home/hatch/workspace/mcp-rebuild-100/harness/fixtures/ediscovery-tools.json --rebuild "stdio:node /home/hatch/workspace/mcp-rebuild-100/builds/tarbrief/dist/cli.js mcp" --out /home/hatch/workspace/mcp-rebuild-100/builds/tarbrief/parity-out` → **verdict PASS, parity 100.0**
   (15/15 identical, 0 missing, 0 extra, no schema diffs).
   Output in `parity-out/`.
