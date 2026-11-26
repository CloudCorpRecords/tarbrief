# Changelog

## 0.1.0 (2026-10-28)

- First release: a forwarding client for the hosted eDiscovery Decoder news and TAR calculator MCP server. The 15 captured tools are answered locally for tools/list, and every tools/call is forwarded upstream over a streamable-HTTP JSON-RPC session (initialize, notifications/initialized, tools/call, honouring the Mcp-Session-Id header when the upstream issues one).
- Tools: `ping`, `list_capabilities`, `get_demo_guide`, `get_resource_content`, `get_prompt_template`, `search_news`, `get_news_brief`, `calculate_review_metrics`, `calculate_elusion`, `calculate_sample_size`, `calculate_tar_recall_estimate`, `calculate_prevalence_richness`, `calculate_control_set_recall`, `compare_tar_cutoffs`, `validate_sample_design`. Titles are served exactly as captured.
- Upstream results pass through verbatim, including the isError flag; upstream failures surface as `tarbrief error:` text results.
- One bin serves the CLI (one subcommand per tool, plus `--version`) and the stdio MCP server (`mcp` subcommand). The upstream endpoint can be overridden via `TARBRIEF_MCP_URL`. The upstream record declares no headers and the endpoint is keyless, so no auth header is ever sent.
