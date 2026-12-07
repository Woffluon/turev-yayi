# Türev Yayı — Tasarım Sistemi (Design System)

## Genel Bakış

Türev Yayı, saf beyaz kanvas (`#ffffff`) ve yüksek kontrastlı siyah mürekkep (`#000000`) üzerine kurulu, aydınlık bir akıllı tahta ve masaüstü arayüz dilini benimser. Renk, dekoratif tema olarak değil; yalnızca 3B stüdyo atmosferi (`#f3f9fe`), aktif odak/teğet vurgusu (`#28b5f6`) ve matematiksel durum geri bildirimleri için kontrollü biçimde kullanılır.

### Temel İlkeler

- **İki tonlu netlik:** Siyah (`#000000`) ana metin, birincil kapsül aksiyonlar ve `f(x)` eğrisi içindir; `#28b5f6` (Cyan) ise seçili odak, sol teğet ve birinci türev `f'(x)` vurgusudur.
- **Sıfır süs metni:** Pazarlama paragrafları, açılış ekranı hikaye metinleri ve dekoratif rozet kalabalığı yer almaz; yalnızca aktif denklem, canlı veriler ve doğrudan eylem etiketleri bulunur.
- **Akıllı tahta ergonomisi:** `1280px` ve üzeri genişliklerde tüm arayüz tek bir `100dvh` görünüm alanına (`overflow: hidden`) sığar; dokunmatik hedefler en az `44–48px` yüksekliğindedir.
- **Kapsamlı yüzey disiplini:** Ana zemin saf beyaz (`#ffffff`), ikincil yüzeyler `%4` siyah yıkama (`rgba(0, 0, 0, 0.04)` / `#f5f5f5`), çerçeveler `1px solid rgba(0, 0, 0, 0.12)` (`#e0e0e0`) ve köşe yuvarlaklıkları `6.1px` (medya çerçeveleri), `40px` (aksiyon butonları) ile `9999px` (segmentli sekmeler) olarak sabitlenir.

---

## Renkler

### Vurgu ve Atmosfer

| Ad | Değer | Token | Roller | Kullanım |
|---|---|---|---|---|
| Cyan Vurgu | `#28b5f6` | `--color-headline-accent` | text, accent, vector | Seçili kontrol vurgusu, sol teğet vektörü, `f'(x)` grafiği ve marka eklem noktası. |
| Stüdyo Atmosferi | `#f3f9fe` | `--color-air` | background | 3B Aydınlık Stüdyo arka planı ve hafif mavi atmosfer geçişi. |

### Nötrler

| Ad | Değer | Token | Roller | Kullanım |
|---|---|---|---|---|
| Ana Mürekkep | `#000000` | `--color-ink` | text, action, background | Ana metinler, birincil siyah kapsül butonlar ve `f(x)` eğrisi. |
| İkincil Gri | `#666666` | `--color-muted` | text | İkincil açıklamalar ve etiketler (`rgba(0, 0, 0, 0.6)`). |
| İnce Kenarlık | `#e0e0e0` | `--color-edge` | border | Kontrol kartları ve medya çerçevelerinde `rgba(0, 0, 0, 0.12)` kenarlık. |
| Soluk Yıkama | `#f5f5f5` | `--color-wash` | surface, background, action | İkincil kapsül butonlar ve aktif sekme dolgusu (`rgba(0, 0, 0, 0.04)`). |
| Beyaz Kanvas | `#ffffff` | `--color-canvas` | background, surface, text | Sayfa zemini, 2B mikroskop tuvali ve ters aksiyon metni. |

### Semantik Durum Renkleri (Matematiksel & Fiziksel Geri Bildirim)

| Durum | Değer | Kullanım |
|---|---|---|
| Geçti / Sürekli & Türevli | `#10b981` | 4 adımlı doğrulama şeridinde onay (`✓`), birleşik teğet ışığı |
| Hata / Süreksiz / Delik | `#ef4444` | `f(0)` boş delik halkası, düşey asimptot duvarı, `f'` sıçrama işareti |
| Sağ Teğet / Kırılma | `#f97316` | Sivri köşede sağ teğet vektör oku ve kırılma açısı yayı |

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
| `action` | Inter | 500 | 14px–15px | 1.0 | normal | Kapsül butonlar ve segmentli sekmeler |
| `telemetry` | Inter / Mono | 500 | 13px–14px | 1.3 | normal | `tabular-nums` canlı `x`, `f(x)`, `f'(x)` okumaları |

---

## Köşe Yuvarlaklıkları ve Bileşenler

| Öğe | Radius | Ölçü ve Davranış |
|---|---|---|
| Medya & Kontrol Çerçevesi (`.media-frame`) | `6.1px` | `background: #ffffff; border: 1px solid rgba(0, 0, 0, 0.12)` |
| Birincil Kapsül Buton (`.btn-primary`) | `40px` | `height >= 44px; padding: 0 20px; background: #000000; color: #ffffff` |
| İkincil Kapsül Buton (`.btn-secondary`) | `40px` | `height >= 44px; background: rgba(0, 0, 0, 0.04); color: #000000` |
| Segmentli Sekmeler (`.segmented-tabs`) | `9999px` | `border: 1px solid rgba(0, 0, 0, 0.12); padding: 4px`; seçili sekme `44px` soluk yıkama |
| Dokunmatik Tuş Takımı (`.touch-key`) | `6.1px`–`8px` | En az `48px` dokunmatik hedef |

---

## Yerleşim ve Hareket Kuralları

- **Üst Bar:** `64px` yükseklik; solda marka logosu (`32×32`), ortada 3 segmentli sekme (`1 Keşif`, `2 AYT Hesapla`, `3 Tahmin & Denklem`), sağda Kamera ve Ses kontrolleri.
- **2 Sütunlu Çalışma Alanı (`>= 1280px`):** Sol `~62%` 3B Aydınlık Stüdyo sahnesi; sağ `~38%` üstte 2B `1000×` Mikroskop + 4 adımlı şerit, altta aktif sekme kontrol kartı (`100dvh`, `0px` taşma).
- **Hareket:** Buton ve sekme geçişleri kısa (`0.2s`–`0.3s`) tutulur; 3B ağır çekim (`0.25×`) yalnızca sürekli ama türevlenemeyen kırılma anını kanıtlamak için devreye girer.

---

## Yapılacaklar ve Kaçınılacaklar

### Yap
- Hiyerarşiyi ağır kalın (`700`) yerine `500` ağırlıkla kur.
- İkincil metinlerde renkli gri skalası yerine siyahın `%60` opaklığını (`#666666`) kullan.
- Tüm etkileşimli hedefleri akıllı tahta dokunmatiği için en az `44–48px` tut.

### Kaçın
- Tüm başlıkları cyan yapma; `#28b5f6` yalnızca odak, sol teğet ve `f'(x)` vurgusuna aittir.
- Her kartın etrafına ağır kutu gölgesi ekleme; çerçeve ayrımı `1px solid rgba(0, 0, 0, 0.12)` ile sağlanır.
- Gereksiz dekoratif metin, pazarlama sloganı veya sayfa kaydırması ekleme.
