# rekabet-karar-mcp

Yargı MCP'nin **ABD** muadili: ABD federal içtihadında rekabet/antitröst kararlarını
resmi ve açık veritabanından (CourtListener, Free Law Project) arayan bir MCP sunucusu.
Rekabet hukuku tezi için ABD kararlarının doğrulanmış künyesini ve tam metnini getirir.
(AB tarafı — CURIA/EUR-Lex — ikinci sürümde eklenecek.)

## Araçlar

- **us_karar_ara** — ABD federal içtihadında İngilizce tam metin arama. Dava adı,
  mahkeme, tarih (dateFiled), atıf (citation), docket ve `opinion_id` döndürür.
- **us_karar_getir** — `opinion_id` ile bir görüşün tam metnini + künyesini getirir.
  Dipnottaki birebir doğrulama pasajları bu metinden alınır.

Künye, dava adı, tarih ve alıntılar API'den gelen ham veridir; sunucu bunları uydurmaz.

## Gereksinim

- Node.js 22.18+ / 24 (`.ts` dosyasını derlemeden çalıştırmak için). Kurulu sürüm: v24.
- CourtListener **ücretsiz API token'ı** (tam metin getirme için zorunlu; arama token'sız da çalışır ama düşük hız limitiyle).

## Kurulum

```powershell
cd C:\Users\acer\Desktop\rekabet-karar-mcp
npm install
```

### Ücretsiz token alma (tek seferlik, kullanıcı yapar)

1. https://www.courtlistener.com/ adresinde ücretsiz hesap oluştur.
2. Profil → **Profile → API** bölümünden bir **API token** üret.
3. Token'ı `mcp-config-ornek.json` içindeki `COURTLISTENER_TOKEN` alanına yapıştır.

> Not: Hesap açma ve şifre girme işlemlerini yalnızca kullanıcı yapar; sunucu token'ı
> ortam değişkeninden (env) okur, kod içinde token saklanmaz.

## Hızlı test (MCP'siz)

```powershell
# token'sız (yalnızca arama çalışır)
node server.ts --selftest "consumer welfare Sherman Act"

# token ile (arama + tam metin)
$env:COURTLISTENER_TOKEN = "SENIN_TOKENIN"
node server.ts --selftest "predatory pricing recoupment"
```

## Claude'a ekleme

`mcp-config-ornek.json` içindeki `mcpServers` bloğunu Claude'un MCP yapılandırmasına
ekle, token'ı gir, oturumu yeniden başlat. Sonraki oturumda `us_karar_ara` ve
`us_karar_getir` araçları — Yargı MCP gibi — hazır gelir.

## Veri kaynağı

CourtListener REST API v4 (https://www.courtlistener.com/api/rest/v4/) — Free Law Project.
