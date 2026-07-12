/**
 * core.ts — rekabet-karar-mcp ortak cekirdegi.
 *
 * CourtListener REST API v4 cagrilari ve iki MCP araci (us_karar_ara,
 * us_karar_getir) burada tanimlidir. Hem stdio sunucusu (server.ts, Claude
 * Code icin) hem HTTP sunucusu (server-http.ts, claude.ai connector icin)
 * bu dosyayi kullanir; boylece tek kaynak, iki tasima (transport).
 *
 * Veri kaynagi: https://www.courtlistener.com/api/rest/v4/
 * Kimlik: Authorization: Token <token>  (COURTLISTENER_TOKEN env veya token.txt)
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const BASE = "https://www.courtlistener.com/api/rest/v4";
const SITE = "https://www.courtlistener.com";

/**
 * Token oncelik sirasi: COURTLISTENER_TOKEN env > core.ts yanindaki token.txt.
 * token.txt icinde '#' ile baslayan satirlar yok sayilir; ilk gecerli satir token'dir.
 * Bos ise anonim calisir (yalnizca arama; tam metin getirme 401 verir).
 * NOT: Deploy ortaminda token.txt olmaz; token COURTLISTENER_TOKEN env'inden gelir.
 */
function loadToken(): string {
  const fromEnv = (process.env.COURTLISTENER_TOKEN ?? "").trim();
  if (fromEnv) return fromEnv;
  try {
    const here = dirname(fileURLToPath(import.meta.url));
    const raw = readFileSync(join(here, "token.txt"), "utf8");
    const line = raw
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find((s) => s.length > 0 && !s.startsWith("#"));
    return line ?? "";
  } catch {
    return "";
  }
}

export const TOKEN = loadToken();

function headers(): Record<string, string> {
  const h: Record<string, string> = {
    "User-Agent": "rekabet-karar-mcp/0.1 (hukuk arastirma araci)",
    Accept: "application/json",
  };
  if (TOKEN) h["Authorization"] = `Token ${TOKEN}`;
  return h;
}

export async function apiGet(path: string, params?: Record<string, string>): Promise<any> {
  const url = new URL(`${BASE}${path}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
    }
  }
  const res = await fetch(url, { headers: headers() });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `CourtListener API hatasi ${res.status} ${res.statusText}. ` +
        (res.status === 429
          ? "Hiz limiti asildi (token'siz limitler dusuktur; COURTLISTENER_TOKEN ekleyin)."
          : body.slice(0, 300))
    );
  }
  return res.json();
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#\d+;/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const ORDER: Record<string, string> = {
  ilgi: "score desc",
  tarih_yeni: "dateFiled desc",
  tarih_eski: "dateFiled asc",
};

interface SearchResult {
  caseName?: string;
  caseNameFull?: string;
  court?: string;
  court_id?: string;
  dateFiled?: string;
  citation?: string[];
  docketNumber?: string;
  absolute_url?: string;
  cluster_id?: number;
  opinions?: Array<{ id?: number; snippet?: string }>;
}

export function formatSearch(data: any, limit: number): string {
  const results: SearchResult[] = Array.isArray(data?.results) ? data.results : [];
  const total = data?.count ?? results.length;
  if (results.length === 0) {
    return "Sonuc bulunamadi. Sorguyu (Ingilizce anahtar kelimelerle) genisletmeyi deneyin.";
  }
  const lines: string[] = [];
  lines.push(`Toplam eslesme: ${total}. Ilk ${Math.min(limit, results.length)} sonuc:\n`);
  results.slice(0, limit).forEach((r, i) => {
    const op = r.opinions?.[0];
    const cite = (r.citation ?? []).join("; ") || "(resmi atif yok)";
    const url = r.absolute_url ? `${SITE}${r.absolute_url}` : "(link yok)";
    lines.push(
      [
        `${i + 1}. ${r.caseName ?? r.caseNameFull ?? "(isimsiz)"}`,
        `   Mahkeme: ${r.court ?? r.court_id ?? "?"}`,
        `   Tarih (dateFiled): ${r.dateFiled ?? "?"}`,
        `   Atif: ${cite}`,
        `   Dosya no (docket): ${r.docketNumber ?? "?"}`,
        `   opinion_id: ${op?.id ?? "?"}   cluster_id: ${r.cluster_id ?? "?"}`,
        `   Kaynak: ${url}`,
        op?.snippet ? `   Pasaj: ${stripHtml(op.snippet).slice(0, 400)}` : "",
      ]
        .filter(Boolean)
        .join("\n")
    );
  });
  lines.push(
    "\nTam metin ve dipnot pasaji icin: us_karar_getir(opinion_id=...) cagirin."
  );
  return lines.join("\n");
}

/**
 * Iki araci verilen MCP sunucusuna kaydeder. Tasima (stdio/HTTP) fark etmez.
 */
export function registerTools(server: McpServer): void {
  server.registerTool(
    "us_karar_ara",
    {
      title: "ABD rekabet karari ara",
      description:
        "ABD federal ictihadinda (CourtListener) tam metin arama yapar; rekabet/antitrost kararlarini bulmak icin. " +
        "Sorgu Ingilizce anahtar kelimelerle verilir (or. 'consumer welfare Sherman Act', 'predatory pricing recoupment'). " +
        "Dava adi, mahkeme, tarih, atif (citation) ve opinion_id doner. Kunye uydurulmaz; ham API verisidir.",
      inputSchema: {
        sorgu: z.string().describe("Ingilizce tam metin arama sorgusu"),
        mahkeme: z
          .string()
          .optional()
          .describe("Opsiyonel court id filtresi: scotus, ca9, cand vb."),
        tarih_baslangic: z
          .string()
          .optional()
          .describe("YYYY-MM-DD; bu tarihten sonra karara verilenler (filed_after)"),
        tarih_bitis: z
          .string()
          .optional()
          .describe("YYYY-MM-DD; bu tarihten once (filed_before)"),
        siralama: z
          .enum(["ilgi", "tarih_yeni", "tarih_eski"])
          .optional()
          .describe("Siralama; varsayilan ilgi (relevance)"),
        limit: z.number().int().min(1).max(20).optional().describe("Sonuc sayisi (varsayilan 10)"),
      },
    },
    async ({ sorgu, mahkeme, tarih_baslangic, tarih_bitis, siralama, limit }) => {
      const data = await apiGet("/search/", {
        type: "o",
        q: sorgu,
        court: mahkeme ?? "",
        filed_after: tarih_baslangic ?? "",
        filed_before: tarih_bitis ?? "",
        order_by: ORDER[siralama ?? "ilgi"],
      });
      return { content: [{ type: "text", text: formatSearch(data, limit ?? 10) }] };
    }
  );

  server.registerTool(
    "us_karar_getir",
    {
      title: "ABD karar tam metni getir",
      description:
        "Bir gorusun (opinion) tam metnini ve kunyesini getirir. opinion_id, us_karar_ara sonucundaki opinion_id'dir. " +
        "Dipnot dogrulama blogu icin birebir pasajlar bu metinden alinir.",
      inputSchema: {
        opinion_id: z.number().int().describe("us_karar_ara sonucundaki opinion_id"),
        maks_karakter: z
          .number()
          .int()
          .min(1000)
          .max(60000)
          .optional()
          .describe("Donen metin uzunlugu ust siniri (varsayilan 18000)"),
      },
    },
    async ({ opinion_id, maks_karakter }) => {
      const op = await apiGet(`/opinions/${opinion_id}/`);
      let meta = "";
      // Kume (cluster) kunyesi: dava adi, tarih, atiflar
      const clusterUrl: string | undefined = op?.cluster;
      if (clusterUrl) {
        try {
          const cRes = await fetch(clusterUrl, { headers: headers() });
          if (cRes.ok) {
            const c: any = await cRes.json();
            const cites = Array.isArray(c?.citations)
              ? c.citations
                  .map((x: any) =>
                    [x.volume, x.reporter, x.page].filter(Boolean).join(" ")
                  )
                  .filter(Boolean)
                  .join("; ")
              : "";
            meta = [
              `Dava adi: ${c?.case_name ?? c?.case_name_full ?? "?"}`,
              `Karar tarihi (date_filed): ${c?.date_filed ?? "?"}`,
              cites ? `Atif: ${cites}` : "",
              c?.absolute_url ? `Kaynak: ${SITE}${c.absolute_url}` : "",
            ]
              .filter(Boolean)
              .join("\n");
          }
        } catch {
          /* kunye alinamazsa metinle devam */
        }
      }
      const raw: string =
        (op?.plain_text && String(op.plain_text)) ||
        (op?.html_with_citations && stripHtml(String(op.html_with_citations))) ||
        (op?.html && stripHtml(String(op.html))) ||
        (op?.html_lawbox && stripHtml(String(op.html_lawbox))) ||
        (op?.html_columbia && stripHtml(String(op.html_columbia))) ||
        "";
      const cap = maks_karakter ?? 18000;
      const text =
        raw.length > cap
          ? raw.slice(0, cap) +
            `\n\n[...kesildi, tam uzunluk ${raw.length} karakter. Daha fazlasi icin maks_karakter yukseltin...]`
          : raw;
      const out = [
        meta || `opinion_id ${opinion_id}`,
        "\n---- KARAR METNI ----\n",
        text || "(Bu gorus icin metin alani bos dondu.)",
      ].join("\n");
      return { content: [{ type: "text", text: out }] };
    }
  );
}
