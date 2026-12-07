# Katkı Kılavuzu (Contributing)

Türev Yayı'na kod, test veya dokümantasyon katkısında bulunmadan önce aşağıdaki müfredat, tasarım, güvenlik ve doğrulama kurallarını inceleyin. Mimari ve ajan yönergeleri için [`AGENTS.md`](./AGENTS.md) ve [`design.md`](./design.md) dosyalarına bakın.

---

## 1. Kapsam ve Müfredat Sınırı (MEB 12. Sınıf AYT)

- Uygulamadaki tüm matematiksel hesaplar, grafikler ve açıklamalar MEB 12. sınıf AYT **Limit**, **Süreklilik** ve **Birinci Türev** kazanımlarıyla sınırlıdır.
- **Kapsam dışı konular:** İkinci türev (`f''`), konkavlık (içbükeylik/dışbükeylik), dönüm noktası, G-kuvveti eğrilik hesabı ve L'Hôpital kuralı eklenmez.
- `x = 0` kritik noktasındaki **4 adımlı doğrulama sırası** (`1 Tanım → 2 Limit → 3 Süreklilik → 4 Türev`) korunur.

---

## 2. Güvenlik ve Çevrimdışı Kuralları

- **Sıfır `eval()`:** Kullanıcı ifadeleri yalnızca `src/math/parser.ts` içindeki beyaz-listeli AST ayrıştırıcısından geçirilir; `eval()`, `new Function()` veya dinamik betik yürütmesi eklenmez.
- **Sıfır Depolama / Veri Toplama:** `localStorage`, `sessionStorage`, çerez, analitik izleyici veya harici API çağrısı eklenmez. Uygulama durumu yalnızca RAM içinde (`src/store/`) tutulur.
- **Sıfır Harici CDN:** Yazı tipleri (`@fontsource/inter`), KaTeX CSS/fontları, 3B GLB modelleri ve HDRI dosyaları harici URL'den yüklenmez; yerel pakete (`dist/`, `public/`) dahil edilir (`useGLTF(path, false)`).
- **3B Varlık Lisansı:** Yeni 3B model veya HDRI yalnızca **CC0** ya da **CC-BY 4.0** lisanslı olabilir; kaynak ve lisans kaydı [`public/models/LICENSES.md`](./public/models/LICENSES.md) ve [`public/models/manifest.json`](./public/models/manifest.json) dosyalarına eklenmelidir.

---

## 3. Doğrulama Kapıları

Pull Request açmadan önce `package.json` ve `playwright.config.ts` ile tanımlanan aşağıdaki kontrollerin yerel ortamda hatasız tamamlanması gerekir:

```bash
npm run typecheck
npm test
npm run build
npx playwright test
```

- İlk kez E2E testlerini çalıştırıyorsanız öncesinde `npx playwright install chromium` ile tarayıcı ikilisini kurun (`playwright.config.ts` otomatik olarak `npm run preview -- --port 4173 --strictPort` başlatır).
- TypeScript `strict: true` ayarında `any` kullanmayın.
- Çekirdek matematik, store, mikroskop veya arayüz değişikliklerinde `src/**/*.test.{ts,tsx}` dosyalarına ilgili birim testlerini ekleyin.
- Görünüm veya yerleşim değişikliklerinde `1920×1080` ve `1366×768` çözünürlüklerinde dikey/yatay taşma (`scrollHeight <= innerHeight`, `scrollWidth <= innerWidth`) oluşmadığını `tests/e2e/smartboard.spec.ts` ile doğrulayın.

---

## 4. Commit ve Pull Request Disiplini

- **Atomik Commit:** Her commit tek bir mantıksal değişikliği içerir. İlgisiz biçimlendirme değişiklikleri veya `.env*`, `.codegraph/`, `test-results/`, `playwright-report/`, `dist/` gibi `.gitignore` kapsamındaki dosyalar sahneye alınmaz.
- **Conventional Commits Biçimi:** `<tür>(<kapsam>): <kısa ve net açıklama>`
  - `feat`: Yeni özellik
  - `fix`: Hata giderme
  - `refactor`: Davranışı değiştirmeyen kod sadeleştirme
  - `perf`: Performans iyileştirmesi
  - `test`: Test ekleme veya güncelleme
  - `docs`: Dokümantasyon değişikliği
  - `chore`: Yapılandırma ve rutin bakım
- **PR Açıklaması:** Değişikliği şu üç başlıkla özetleyin:
  1. **Neden:** Çözdüğü sorun veya eklediği gereksinim.
  2. **Ne Değişti:** Dokunulan modüller ve dosyalar.
  3. **Nasıl Test Edildi:** Çalıştırılan doğrulama komutları ve gözlenen çıktılar.
