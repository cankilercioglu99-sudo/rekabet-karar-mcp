/**
 * server-http.ts — rekabet-karar-mcp HTTP (Streamable HTTP) sunucusu.
 *
 * claude.ai (chat/Projects) "custom connector" olarak bu sunucuya baglanir.
 * Araclar ve API mantigi core.ts'te; bu dosya yalnizca HTTP tasimasini kurar.
 *
 * Durumsuz (stateless) mod: her istek icin taze McpServer + transport. Bu,
 * bulut barindirma (Render/Railway vb.) icin en dayanikli yoldur.
 *
 * Ortam degiskenleri:
 *   PORT               -> dinlenecek port (barindirici otomatik verir; yerelde 3000)
 *   COURTLISTENER_TOKEN-> CourtListener API token'i (core.ts okur)
 *   MCP_PATH_SECRET    -> opsiyonel; verilirse MCP ucu /<secret>/mcp olur (tahmin
 *                         edilemez URL ile basit koruma). Bos ise uc /mcp'dir.
 *
 * Uc noktalar:
 *   POST  /mcp (veya /<secret>/mcp)  -> MCP JSON-RPC
 *   GET   /                          -> saglik kontrolu
 */

import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { registerTools } from "./core.ts";

const PORT = Number(process.env.PORT ?? 3000);
const SECRET = (process.env.MCP_PATH_SECRET ?? "").trim();
const MCP_PATH = SECRET ? `/${SECRET}/mcp` : "/mcp";

const app = express();
app.use(express.json({ limit: "4mb" }));

// Saglik kontrolu — barindirici ve tarayici testi icin.
app.get("/", (_req, res) => {
  res.type("text/plain").send("rekabet-karar-abd MCP (HTTP) calisiyor. MCP ucu: POST " + MCP_PATH);
});

// MCP JSON-RPC — durumsuz mod: her POST icin taze sunucu + transport.
app.post(MCP_PATH, async (req, res) => {
  const server = new McpServer({ name: "rekabet-karar-abd", version: "0.1.0" });
  registerTools(server);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => {
    transport.close();
    server.close();
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (e) {
    console.error("MCP istek hatasi:", e);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: "2.0",
        error: { code: -32603, message: "Sunucu ic hatasi" },
        id: null,
      });
    }
  }
});

// Durumsuz modda GET/DELETE (SSE akisi / oturum sonlandirma) desteklenmez.
const methodNotAllowed = (_req: express.Request, res: express.Response) => {
  res.status(405).json({
    jsonrpc: "2.0",
    error: { code: -32000, message: "Method Not Allowed." },
    id: null,
  });
};
app.get(MCP_PATH, methodNotAllowed);
app.delete(MCP_PATH, methodNotAllowed);

app.listen(PORT, () => {
  console.error(`rekabet-karar-abd HTTP MCP dinliyor: port ${PORT}, uc ${MCP_PATH}`);
});
