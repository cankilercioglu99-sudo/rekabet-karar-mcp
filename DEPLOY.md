# rekabet-karar-abd'yi claude.ai'ye bağlama (deploy kılavuzu)

Amaç: bu MCP sunucusunu bir URL'de barındırıp claude.ai'ye "custom connector"
olarak eklemek. Böylece **her chat'te ve Projects'te** ABD rekabet kararı arama
araçları (`us_karar_ara`, `us_karar_getir`) kullanılabilir.

Yerel (Claude Code) kullanım hiç değişmedi: eskisi gibi `server.ts` ile çalışır.
HTTP sürümü ayrı dosyadır (`server-http.ts`) ve aynı çekirdeği (`core.ts`) kullanır.

---

## Adım 1 — Kodu GitHub'a koy

1. github.com'da yeni bir **private** repo aç: `rekabet-karar-mcp`
2. Bu klasörde (git zaten hazırlandı) uzak adresi ekleyip gönder:

   ```bash
   cd C:\Users\acer\Desktop\rekabet-karar-mcp
   git remote add origin https://github.com/<KULLANICI_ADIN>/rekabet-karar-mcp.git
   git branch -M main
   git push -u origin main
   ```

   `token.txt` ve `node_modules` `.gitignore`'da olduğu için **GitHub'a token gitmez.**

---

## Adım 2 — Render'da yayına al (ücretsiz)

1. render.com'a GitHub ile giriş yap.
2. **New +** > **Blueprint** > `rekabet-karar-mcp` reposunu seç.
   (Depodaki `render.yaml` ayarları otomatik okur.)
3. Deploy sırasında **`COURTLISTENER_TOKEN`** değerini sorar → CourtListener
   token'ını yapıştır. (`MCP_PATH_SECRET` otomatik üretilir.)
4. Deploy bitince servis adresin şu olur:
   `https://rekabet-karar-abd.onrender.com`

### MCP uç adresini öğren
- Render panelinde **Environment** sekmesinden `MCP_PATH_SECRET` değerini kopyala.
- Senin MCP uç adresin:
  `https://rekabet-karar-abd.onrender.com/<MCP_PATH_SECRET>/mcp`
- Test: tarayıcıda kök adrese (`.../`) girince
  "rekabet-karar-abd MCP (HTTP) calisiyor" yazısını görmelisin.

> Ücretsiz planda servis 15 dk kullanılmazsa uykuya geçer; ilk çağrı ~1 dk
> gecikebilir, sonra normalleşir. Hep açık kalsın istersen Render'da $7/ay'lık
> "Starter" plana geçmen yeterli (kod değişmez).

---

## Adım 3 — claude.ai'ye connector olarak ekle

1. claude.ai > **Settings** > **Connectors** > **Add custom connector**
2. **Name:** `Rekabet ABD`
3. **URL:** Adım 2'deki uç adres:
   `https://rekabet-karar-abd.onrender.com/<MCP_PATH_SECRET>/mcp`
4. Kaydet. Bağlantı kurulunca `us_karar_ara` ve `us_karar_getir` araçları görünür.
5. Bir **Project** içinde kullanmak için o Project'in ayarlarından bu connector'ı
   etkinleştir.

---

## Alternatif barındırıcılar
Aynı `npm run start:http` komutu her yerde çalışır. Railway / Fly.io / bir VPS de
olur. Tek gereken: `COURTLISTENER_TOKEN` (ve istenirse `MCP_PATH_SECRET`) ortam
değişkenlerini vermek ve Node >= 22.6 kullanmak.

## Güvenlik notu
`MCP_PATH_SECRET` tanımlıysa uç adres tahmin edilemez; temel koruma budur. Daha
sıkı bir yetkilendirme (OAuth) istersen ayrıca eklenebilir — CourtListener token'ı
düşük riskli (ücretsiz API) olduğu için başlangıç için gizli-yol yeterlidir.
