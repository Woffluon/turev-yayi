# Türev Yayı — Tasarım Sistemi (Design System)

## Genel Bakış

Türev Yayı; sıcak teknik-çizim kağıdı kanvası (`#f8f6f1`), yüksek kontrastlı koyu demir-çelik mürekkep (`#1b2128`), sinyal mavisi (`#0284c7`) ve pirinç/amber (`#d97706`) aksanlar üzerine kurulu **Endüstriyel Demiryolu Mühendislik** akıllı tahta tasarım dilini benimser. Renk dekoratif tema olarak değil; 3B stüdyo atmosferi (`#eef5fa`), birinci türev `f'(x)` ve odak vurgusu (`#0284c7` / `#28b5f6`), hız/kırılma telemetrisi (`#d97706`) ve matematiksel durum geri bildirimleri için kontrollü biçimde kullanılır.

### Temel İlkeler

- **Endüstriyel mühendislik netliği:** Koyu demir-çelik (`#1b2128`) ana metin, birincil kapsül aksiyonlar ve `f(x)` eğrisi içindir; sinyal mavisi (`#0284c7`) seçili odak, performans katmanı vurgusu ve `f'(x)` grafiği içindir; pirinç/amber (`#d97706`) hız göstergesi ve kırılma açısı vurgusudur.
- **Sıfır süs metni:** Pazarlama paragrafları, açılış ekranı hikaye metinleri ve dekoratif rozet kalabalığı yer almaz; yalnızca aktif denklem, canlı veriler, sahne içi oyun HUD'u ve doğrudan eylem etiketleri bulunur.
- **Akıllı tahta ergonomisi:** `1280px` ve üzeri genişliklerde tüm arayüz tek bir `100dvh` görünüm alanına (`overflow: hidden`) sığar; ana dokunmatik hedefler en az `44–48px`, sahne içi kompakt HUD kapsülleri en az `40–44px` yüksekliğindedir.
- **Teknik çizim yüzeyi disiplini:** Ana zemin sıcak teknik-çizim kağıdı (`#f8f6f1`) ve ince 24px mühendislik ızgarası, kart ve tuval yüzeyleri (`#fcfbf8`), ikincil yıkama (`rgba(27, 33, 40, 0.05)`), ray çeliği kenarlık (`rgba(27, 33, 40, 0.14)`) ve köşe yuvarlaklıkları `6.1px` (medya çerçeveleri), `40px` (aksiyon butonları) ile `9999px` (segmentli sekmeler ve HUD kapsülleri) olarak sabitlenir.

---

## Renkler

### Vurgu, Atmosfer ve Endüstriyel Aksanlar

| Ad | Değer | Token | Roller | Kullanım |
|---|---|---|---|---|
| Sinyal Mavisi | `#0284c7` | `--color-headline-accent` | text, accent, chart | Seçili odak vurgusu, aktif kalite kademesi ve `f'(x)` grafiği. |
| Parlak Sinyal | `#28b5f6` | `--color-signal-bright` | vector, brand | 3B sol teğet vektörü ve marka eklem noktası. |
| Pirinç / Amber | `#d97706` | `--color-brass` | accent, telemetry | Sağ teğet, kırılma açısı yayı, yakalama noktası ve `km/s` hız göstergesi. |
| Stüdyo Atmosferi | `#eef5fa` | `--color-air` | background | 3B Aydınlık Stüdyo arka planı ve gizli eklem buzlu perdesi. |

### Nötrler

| Ad | Değer | Token | Roller | Kullanım |
|---|---|---|---|---|
| Koyu Demir-Çelik | `#1b2128` | `--color-ink` | text, action, curve | Ana metinler, birincil kapsül butonlar, aktif lokomotif seçimi ve `f(x)` eğrisi. |
| Çelik Grisi | `#525c68` | `--color-muted` | text | İkincil açıklamalar, eksen etiketleri ve pasif sekme metinleri. |
| Ray Çeliği Kenarlık | `rgba(27, 33, 40, 0.14)` | `--color-edge` | border | Kontrol kartları, medya çerçeveleri ve HUD kapsül kenarlıkları. |
| Demir Yıkama | `rgba(27, 33, 40, 0.05)` | `--color-wash` | surface, action | İkincil kapsül butonlar ve fare üzeri dolgu tonu. |
| Çizim Kağıdı | `#f8f6f1` | `--color-canvas` | background | Sayfa zemini ve 2B mikroskop dış tuval zemini. |
| Yükseltilmiş Kağıt | `#fcfbf8` | `--color-surface` | surface | Kontrol kartları, tuval içi grafik kutuları ve HUD kapsül zemini. |

### Semantik Durum Renkleri (Matematiksel & Fiziksel Geri Bildirim)

| Durum | Değer | Kullanım |
|---|---|---|
| Geçti / Sürekli & Türevli | `#059669` | 4 adımlı doğrulama şeridinde onay (`✓`), birleşik teğet ve sinyal lambası |
| Hata / Süreksiz / Delik | `#dc2626` | `f(0)` boş delik halkası, düşey asimptot duvarı, `f'` sıçrama işareti |
| Sağ Teğet / Kırılma | `#d97706` | Sivri köşede sağ teğet vektör oku, kırılma açısı yayı ve hız göstergesi |

---

## Tipografi

- **Yazı Tipi:** Yerel paketli **Inter** (`@fontsource/inter`, 400–600 ağırlıkları; `font-variant-numeric: tabular-nums` sayısal okumalar için).
- **Matematik Tipografisi:** Yerel **KaTeX** (`katex/dist/katex.min.css`), en az `18px` gövde boyutu.

| Rol | Yazı Tipi | Ağırlık | Boyut | Satır Yüksekliği | Harf Aralığı | Kullanım |
|---|---|---|---|---|---|---|
| `brand-title` | Inter | 500 | 18px–22px | 1.25 | -0.02em | Üst bar `Türev Yayı` başlığı |
| `section-label` | Inter | 500 | 16px–18px | 1.3 | -0.01em | Kontrol kartı başlıkları |
| `formula` | KaTeX | 400–500 | >= 18px | 1.4 | normal | Parçalı fonksiyon formül gösterimi |
| `body` | Inter | 400 | 15px–16px | 1.5 | -0.01em | Görev metinleri ve adım açıklamaları |
| `action` | Inter | 500–600 | 12.5px–15px | 1.0 | normal | Kapsül butonlar, segmentli sekmeler ve HUD seçicileri |
| `telemetry` | Inter / Mono | 500–600 | 13px–14px | 1.3 | normal | `tabular-nums` canlı `km/s`, `x`, `f(x)`, `f'(x)` ve FPS okumaları |

---

## Köşe Yuvarlaklıkları ve Bileşenler

| Öğe | Radius | Ölçü ve Davranış |
|---|---|---|
| Medya & Kontrol Çerçevesi (`.media-frame`) | `6.1px` | `background: #fcfbf8; border: 1px solid rgba(27, 33, 40, 0.14)` |
| Birincil Kapsül Buton (`.btn-primary`) | `40px` | `height >= 48px; padding: 0 20px; background: #1b2128; color: #fcfbf8` |
| İkincil Kapsül Buton (`.btn-secondary`) | `40px` | `height >= 48px; background: rgba(27, 33, 40, 0.05); color: #1b2128` |
| Segmentli Sekmeler (`.segmented-tabs`) | `9999px` | `border: 1px solid rgba(27, 33, 40, 0.14); padding: 4px`; aktif sekme `#1b2128` dolgu |
| Sahne İçi Oyun HUD'u (`StageOverlayHud`) | `9999px` / `13px` | Üstte `Buharlı`/`Dizel`/`Banliyö` lokomotif ve `Oto`/`Faz 1`/`Faz 2`/`Faz 3-4` FATİH kalite kapsülleri + FPS rozeti (`>= 40–44px`); altta faz, `km/s`, `x`, `f(x)`, `f'(x)` ve `scaleX` gaz çubuğu |
| Dokunmatik Tuş Takımı (`.touch-key`) | `4px`–`6.1px` | En az `48px` dokunmatik hedef |

---

## Yerleşim, Kalite Katmanları ve Hareket Kuralları

- **Üst Bar:** `64px` yükseklik; solda marka logosu (`32×32`), ortada 3 segmentli sekme (`1 Keşif`, `2 AYT Hesapla`, `3 Tahmin & Denklem`), sağda Kamera ve Ses kontrolleri.
- **2 Sütunlu Çalışma Alanı (`>= 1280px`):** Sol `~62%` 3B Aydınlık Stüdyo sahnesi + `StageOverlayHud`; sağ `~38%` üstte 2B `1000×` Mikroskop + 4 adımlı şerit, altta aktif sekme kontrol kartı (`100dvh`, `0px` taşma).
- **FATİH Kalite Katmanları (`src/scene/quality.ts`):** `Oto` donanım algılaması ile `Faz 1` (gölgesiz/HDRI'sız yüksek akıcılık), `Faz 2` (dengeli gölge ve `128px` prosedürel PBR) veya `Faz 3-4` (tam `256px` normal haritalı PBR, `1024` gölge, `ContactShadows`, 1K HDRI ve far konisi) profillerini uygular.
- **Hareket:** Buton ve sekme geçişleri kısa (`0.2s`–`0.3s`) tutulur; 3B ağır çekim (`0.25×`) yalnızca sürekli ama türevlenemeyen kırılma anını kanıtlamak için devreye girer.

---

## Yapılacaklar ve Kaçınılacaklar

### Yap
- Hiyerarşiyi ağır kalın (`700`) yerine `500–600` ağırlık ve net yüksek kontrastla (`#1b2128` / `#f8f6f1`) kur.
- Tüm etkileşimli hedefleri akıllı tahta dokunmatiği için en az `44–48px` (kompakt sahne HUD kapsüllerini `>= 40–44px`) tut.
- 60 FPS `requestAnimationFrame` döngülerinde yalnızca DOM metni ve `transform: scaleX(...)` güncelle; React state yeniden çizimi tetikleme.

### Kaçın
- Tüm başlıkları mavi yapma; `#0284c7` odak, kalite kademesi ve `f'(x)` vurgusuna, `#d97706` hız ve kırılma açısına aittir.
- Her kartın etrafına ağır kutu gölgesi ekleme; çerçeve ayrımı ray çeliği kenarlık (`rgba(27, 33, 40, 0.14)`) ile sağlanır.
- Gereksiz dekoratif metin, pazarlama sloganı veya sayfa kaydırması ekleme.
