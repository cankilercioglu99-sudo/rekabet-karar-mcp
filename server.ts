/**
 * server.ts — rekabet-karar-mcp STDIO sunucusu (Claude Code / yerel kullanim).
 *
 * Araclar ve API mantigi core.ts'te; bu dosya yalnizca stdio tasimasini kurar.
 * claude.ai (chat/Projects) icin HTTP surumu: server-http.ts.
 *
 * Kullanim:
 *   node server.ts              -> MCP sunucusu (stdio)
 *   node server.ts --selftest   -> MCP olmadan API'yi dogrula
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerTools, apiGet, formatSearch, TOKEN } from "./core.ts";

// --- Self-test: MCP olmadan API'yi dogrulamak icin ---
async function selftest() {
  const q = process.argv.slice(3).join(" ") || "consumer welfare Sherman Act";
  console.error(`[selftest] sorgu: "${q}" | token: ${TOKEN ? "var" : "YOK (anonim)"}`);
  const data = await apiGet("/search/", { type: "o", q, order_by: "score desc" });
  console.log(formatSearch(data, 5));
}

async function main() {
  if (process.argv.includes("--selftest")) {
    await selftest();
    return;
  }
  const server = new McpServer({ name: "rekabet-karar-abd", version: "0.1.0" });
  registerTools(server);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("rekabet-karar-abd MCP sunucusu stdio uzerinde calisiyor.");
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});
