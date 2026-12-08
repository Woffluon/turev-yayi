<div align="left">
  <img src="./public/brand/logo-mark.svg" alt="Türev Yayı" width="44" height="44" />
  <h1>Türev Yayı</h1>
</div>

Lise 12. sınıf (MEB AYT) Limit, Süreklilik ve Birinci Türev konuları için etkileşimli 3B/2B parçalı fonksiyon akıllı tahta simülatörü.

- **Lisans:** [MIT](./LICENSE)
- **Tasarım Sistemi:** [design.md](./design.md)
- **Geliştirici / Ajan Rehberi:** [AGENTS.md](./AGENTS.md)
- **Katkı ve Güvenlik:** [CONTRIBUTING.md](./CONTRIBUTING.md) · [SECURITY.md](./SECURITY.md)

---

## Ne Yapar?

Türev Yayı, `x < 0`, `x = 0` ve `x > 0` dallarından oluşan bir parçalı fonksiyonu (`f₁(x)`, `f(0)`, `f₂(x)`) Endüstriyel Demiryolu Mühendislik estetiğine sahip 3B stüdyo ray sahnesi ve `1000×` yakınlaştırmalı 2B `x = 0` eklem mikroskobuyla aynı anda inceler. Uygulama `1920×1080` ve `1366×768` akıllı tahtalarda dikey/yatay kaydırma olmadan (`100dvh`) tek ekranda çalışır.

### 3B Sahne Oyun HUD'u, Lokomotifler ve FATİH Kalite Katmanları

- **3 Seçilebilir Lokomotif (`StageOverlayHud`):** Sahne içi üst HUD şeridinden **Buharlı** (`steam_br86` — BR 86 Buharlı Lokomotif), **Dizel** (`diesel_f4nv` — F4NV Anahat Dizel) ve **Banliyö** (`commuter_kiha40` — KiHa 40 Banliyö Rayotobüsü) modelleri anlık değiştirilebilir.
- **FATİH Faz 1–4 Performans Katmanları (`src/scene/quality.ts`):** `Oto` donanım algılaması veya elle seçimle **Faz 1** (Temel / Akıcı, DPR `1.0`, gölgesiz), **Faz 2** (Dengeli, `512` gölge, `128px` prosedürel PBR) ve **Faz 3-4** (Tam PBR, `256px` normal haritalı PBR, `1024` gölge + `ContactShadows`, 1K HDRI, far konisi) kademeleri seçilir ve canlı FPS rozetiyle izlenir.
- **Canlı Demiryolu Telemetrisi:** Alt sol oyun HUD'u simülasyon fazını, `km/s` hız göstergesini, `x`, `f(x)`, `f'(x)` değerlerini ve `transform: scaleX(...)` gaz/hız çubuğunu React yeniden çizimi tetiklemeden 60 FPS `rAF` döngüsüyle günceller.

### 3 Çalışma Sekmesi

1. **1 Keşif:** 8 fonksiyon ailesinde 14 hazır örnek (`P01`–`P14`) üzerinde `a`, `b`, `c` ve `f(0)` (`Sayı` / `Tanımsız`) parametrelerini değiştirir; isteğe bağlı `Yumuşak Yakalama` (`|Δ| < 0.04`) ile kritik noktadaki geçişi canlı gösterir.
2. **2 AYT Hesapla:** 5 kademeli AYT görevinde (`A01`–`A05`) `m`, `n`, `k` parametrelerini ayarlayarak süreklilik veya türevlenebilirlik hedefini sağlar; `Test Et` çalıştırılana kadar `x = 0` eklemini ve sağ kolu gizli tutar.
3. **3 Tahmin & Denklem:** Özel `f₁(x)`, `f(0)` ve `f₂(x)` ifadeleri ile açılır dokunmatik matematik tuş takımını (`MathKeypad`) sunar. İsteğe bağlı `Sınıf Tahmini` modunda `Süreksiz` seçildiğinde `Türevlenemez` otomatik kilitlenir (`Süreksiz → Türevlenemez`); simülasyon başlatıldığında `x = 0` eklemi açılarak tahmin doğrulanır.

### 4 Adımlı `x = 0` Kontrol Sırası

Her analiz (`src/math/analyzer.ts`) ve 2B mikroskop doğrulama şeridi (`src/microscope/FourStepBar.tsx`) şu sırayı izler:

1. **1 Tanım:** `f(0)` değeri sonlu ve tanımlı mı?
2. **2 Limit:** Sağ ve sol limitler sonlu ve eşit mi (`lim⁻ = lim⁺`)?
3. **3 Süreklilik:** `f(0) = lim` eşitliği sağlanıyor mu?
4. **4 Türev:** Süreklilik sağlandıktan sonra sağ ve sol birinci türevler sonlu ve eşit mi (`f'(0⁻) = f'(0⁺)`)?

Sürekli ancak türevlenemeyen durumlarda (`continuous_kink`, `continuous_vertical_tangent`) lokomotif `x = 0` eklemine girdiğinde simülasyon `0.25×` ağır çekime geçer ve 3B uzayda sol (`#28b5f6`) / sağ (`#d97706`) teğet vektörleriyle kırılma açısını (`θ°`) gösterir.

---

## Mimari Akış

```mermaid
flowchart LR
    UI["App · TopBar · Sekmeler"] -->|"f₁, f(0), f₂ / Sürgü / Tahmin"| Store["useAppStore (RAM)"]
    Store -->|"PiecewiseSpec"| Math["src/math (AST + Dual AD)"]
    Math -->|"TrackAnalysis"| Store
    Store -->|"60 FPS sceneTelemetry"| Scene["StudioScene (R3F)"]
    Store -->|"60 FPS sceneTelemetry"| Micro["MicroscopePanel (2D Canvas)"]
    Scene -->|"Kaza / Köşe / Varış"| Audio["soundEngine (Web Audio)"]
```

- **Sıfır `eval()` Matematik Motoru:** Kullanıcı denklemleri `src/math/parser.ts` içindeki beyaz-listeli sözcük çözümleyici ve özyinelemeli iniş AST ayrıştırıcısı ile derlenir; birinci türev `src/math/evaluator.ts` içinde **Dual-Number Automatic Differentiation** ile hesaplanır. Tüm matematiksel analiz ve görseller MEB 12. sınıf AYT müfredat sınırları içinde Tanım, Limit, Süreklilik ve Birinci Türev (`f'(x)`) kapsamındadır.
- **Sıfır Harici CDN ve Sıfır Depolama:** Three.js, React Three Fiber, KaTeX, Inter yazı tipleri, CC0 GLB modelleri, 1K HDRI, prosedürel PBR dokular (`src/scene/pbrTextures.ts`) ve yerel ses varlıkları (`public/audio/` + Web Audio sentezi) yerel pakete dahildir. `localStorage`, `sessionStorage`, çerez veya analitik izleyici kullanılmaz.

---

## Kurulum, Geliştirme ve Test

Gereksinimler: Node.js 20+ ve npm.

```bash
npm install
```

| Komut | Açıklama |
|---|---|
| `npm run dev` | Yerel Vite geliştirme sunucusunu başlatır |
| `npm run typecheck` | TypeScript (`strict: true`) tip denetimini çalıştırır (`tsc --noEmit`) |
| `npm test` | Vitest birim testlerini çalıştırır (`src/**/*.test.{ts,tsx}`) |
| `npm run build` | Üretim paketini `dist/` dizinine derler |
| `npm run preview` | Derlenen `dist/` çıktısını yerel önizleme sunucusunda sunar |
| `npx playwright test` | `npm run preview -- --port 4173 --strictPort` üzerinde SwiftShader WebGL E2E paketini çalıştırır |

> İlk kez E2E çalıştırmadan önce Chromium tarayıcı ikilisi kurulu değilse `npx playwright install chromium` ve üretim paketi için `npm run build` çalıştırın.

---

## Klasör Yapısı

```text
src/
  math/         Sıfır-eval AST ayrıştırıcı, Dual-Number AD, 4 adımlı x=0 analizörü,
                LaTeX biçimlendirici, 14 örnek (PRESETS) ve 5 AYT görevi (AYT_TASKS)
  store/        RAM içi Zustand deposu (useAppStore) ve 60 FPS sceneTelemetry köprüsü
  audio/        Web Audio API prosedürel ses sentezleyicisi ve yerel ses motoru (synth.ts)
  scene/        R3F stüdyo sahnesi, ray ağı, 3 lokomotif (Buharlı/Dizel/Banliyö),
                FATİH Faz 1–4 kalite profilleri (quality.ts), prosedürel PBR (pbrTextures.ts),
                0.25× ağır çekim döngüsü, teğet vektörleri ve WebGL yedeği
  microscope/   1000× x=0 eklem mikroskobu, f(x) ve f'(x) grafikleri, FourStepBar
  ui/           TopBar, StageOverlayHud, ExplorePanel, AytPanel, PredictPanel,
                MathKeypad, FormulaDisplay
  hooks/        Girdi alanlarına duyarlı klavye kısayolları (useHotkeys)
  styles/       Endüstriyel Demiryolu Mühendislik tokenları (tokens.css) ve
                100dvh sıfır-kaydırma düzeni (layout.css)
  types/        Paylaşılan TypeScript sözleşmeleri (contracts.ts)
public/
  audio/        Çevrimdışı yerel demiryolu ve uyarı ses varlıkları
  models/       CC0 3B GLB modelleri (vehicle.glb, station.glb), manifest.json ve LICENSES.md
  hdri/         CC0 1K stüdyo HDRI ortam haritası (studio_light_1k.hdr)
  brand/        Geometrik SVG logo seti (logo-mark.svg, logo-mark-mono.svg, favicon.svg) ve BRAND.md
tests/
  e2e/          Akıllı tahta, sıfır kaydırma ve WebGL E2E testleri (smartboard.spec.ts)
```

---

## Klavye Kısayolları

Metin veya sayı giriş alanları (`input`, `textarea`, `select`, `contenteditable`) odaktayken kısayollar devreye girmez (`src/hooks/useHotkeys.ts`).

| Tuş | İşlev |
|---|---|
| `Space` | `idle` iken aktif sekme simülasyonunu başlatır (`2 AYT` sekmesinde `Test Et`, `Sınıf Tahmini` modunda tahmin tamamlanmadan tetiklenmez); çalışırken veya tamamlandığında sıfırlar |
| `R` | Simülasyonu ve aracı başlangıca sıfırlar |
| `1` / `2` / `3` | Sekme geçişi (`1 Keşif` / `2 AYT Hesapla` / `3 Tahmin & Denklem`) |
| `C` | 3B kamera önayarını değiştirir (`Yan` → `3B` → `İç`) |
| `M` | Web Audio ses efektlerini açar / kapatır |

---

## Dağıtım ve Lisans

- **Statik Dağıtım (`vercel.json`):** `npm run build` çıktısı (`dist/`) statik Vite SPA olarak yayınlanır (`X-Content-Type-Options: nosniff` ve `Referrer-Policy: strict-origin-when-cross-origin` başlıklarıyla).
- **Kaynak Kodu:** [MIT Lisansı](./LICENSE) (`Copyright (c) 2026 Efe Arabacı`).
- **3B Modeller ve HDRI:** `vehicle.glb`, `station.glb` ve `studio_light_1k.hdr` dosyaları **CC0 1.0 Universal** lisanslıdır; ayrıntılar [`public/models/LICENSES.md`](./public/models/LICENSES.md) ve [`public/models/manifest.json`](./public/models/manifest.json) dosyalarındadır.
- **Marka Varlıkları:** Kullanım kuralları [`public/brand/BRAND.md`](./public/brand/BRAND.md) dosyasında yer alır.
