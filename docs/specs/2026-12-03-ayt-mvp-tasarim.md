# 12. Sınıf AYT Matematik — 5 Etkileşimli MVP ve Öğretmen Sunum PDF'i Tasarım Sözleşmesi

**Tarih:** 2026-12-03  
**Hazırlayan:** Efe Arabacı  
**Görsel Referans:** `C:\Users\Efe\Downloads\studio.design-DESIGN.md`  
**Anlatım & PDF Standardı:** `visual-explainer`

---

## 1. Amaç, Kapsam ve Anti-Hedefler

### Amaç
Klasik soru bankası bitirme ödevi yerine matematik öğretmeninin onayına sunulacak **5 bağımsız, tarayıcıda çalışan interaktif 2.5B/3B MVP web uygulaması** geliştirmek, her birini **ayrı Vercel adresinde** yayına almak ve hepsini tek bir **7 sayfalık, renkli vektör şemalı A4 PDF raporu** ile savunmaktır.

### Anti-Hedefler (Yapılmayacaklar)
- Çoktan seçmeli soru ekranları, puan/rozet süslemeleri veya pazarlama paragrafları eklenmez.
- Güncel MEB AYT müfredatı dışına çıkan konular (3B döner cisim hacmi, L'Hôpital, karmaşık düzlem fraktalları, sağında `y` olan diferansiyel denklemler) kullanılmaz.
- Arayüz kabuğunda yapay gradyanlar, neon parıltılar, koyu "gaming" tema veya dekoratif dolgu metinleri yer almaz.

---

## 2. Görsel Tasarım Sözleşmesi (`studio.design-DESIGN.md` Uyarlaması)

- **Zemin ve Yüzeyler (Nötr Mimari):**
  - Sayfa zemini: `#f2f2f2` (`--color-canvas`) ve `#eeeeee` (`--color-main`)
  - Kart ve panel yüzeyi: `#ffffff` (`--color-white`), `border: 1px solid #e6e6e6`, `border-radius: 8px`
  - Ana mürekkep ve buton dolgusu: `#222222` (`--color-ink`), ikincil metin `#555555` (`--color-muted`), ince ayraç `#ededed`
  - Seçili/aktif karar vurgusu: `#0275fd` (`--color-blue`, yalnızca seçili kademe veya hedef durum çizgisi için)
- **Renk Dağılım Kuralı:** Doygun renkler arayüz başlıklarında veya sayfa bantlarında değil, **yalnızca 3B simülasyon sahnesinin, 2B matematik mikroskobunun ve PDF içindeki vektör şemaların içinde** yer alır.
- **Tipografi:** `Inter` (500, 600, 700, `-0.04em` başlık tracking) ve `Inter Tight` (kontrol ve buton etiketleri). Tüm sayısal göstergelerde `font-variant-numeric: tabular-nums` zorunludur.
- **Kontrol Elemanları:** Kompakt butonlar (`4px`–`8px` köşe, `#222222` zemin / `#ffffff` metin, tek veya iki kelimelik fiil etiketleri: `Başlat`, `Test Et`, `Sıfırla`, `FPV`).

---

## 3. Tüm MVP'lerde Ortak Mimari ve 3 Kademeli Oynanış

Her HTML uygulaması sıfır derleme adımıyla çalışan tek bağımsız `index.html` dosyasıdır (`Three.js` ESM + özel güvenli matematik ayrıştırıcı + 2B HTML5 Canvas mikroskop):

1. **Üst Çubuk (52px):** Proje numarası + kısa ad, `1 Keşif` / `2 AYT Usta` / `3 Denklem` kademe sekmeleri ve durum rozeti.
2. **Ana Sahne (Sol/Merkez — 3B Three.js):** Matematiksel kural doğrudan fiziksel sonucu belirler (vagonun kopması/sarsılması, sondanın gezegene çarpması veya teğet kilitlenmesi, roketin çakılması, sörfçünün asimptot duvarında kesilmesi, lazerin hedef kristali ıskalaması).
3. **2B Matematik Mikroskobu / Telemetri (Sağ Panel):** Aynı anda çalışan 2B Canvas üzerinde eklem yakınlaştırma (`1000x`), teğet-normal doğruları, diskriminant barometresi veya `a(t) -> v(t) -> h(t)` birikim grafiği çizilir.
4. **3 Kademe Akışı:**
   - **1. Keşif:** Sürgülerle katsayılar değiştirilir; 3B yol ve 2B mikroskop canlı güncellenir.
   - **2. AYT Usta:** Çözüm/yol önizlemesi gizlenir; somut bir AYT problemi verilir, oyuncu katsayıları hesaplayıp girer ve `Test Et` ile tek hamlede fiziksel sonucu görür.
   - **3. Denklem Sandbox:** Güvenli ifade ayrıştırıcısı ile kullanıcının kendi yazdığı `f(x)` veya denklem parametreleri doğrudan 3B sahnede çalıştırılır.

---

## 4. 5 Bağımsız MVP ve Vercel Dağıtım Planı

| Klasör / Proje Adı | Başlık | Merkezdeki 12. Sınıf AYT Konusu | Fiziksel Sonuç & 2B Mikroskop |
| :--- | :--- | :--- | :--- |
| `01-g-kuvveti-mimari` | **G-Kuvveti Mimarı** | Limit, Süreklilik, 1. Türev ($f'_- = f'_+$), 2. Türev ($f''$ Konkavlık / G-Kuvveti) | Süreksizlikte düşüş, köşede raydan çıkma, aşırı $f''$'de G-uyarısı; 1000x eklem mikroskobu + alt alta $f, f', f''$ + FPV kamera |
| `02-teget-firlatici` | **Teğet Fırlatıcı** | Çember Analitiği ($(x-a)^2+(y-b)^2=r^2$), Dış Teğet, $\Delta = 0 \iff d = r$, $m_r \cdot m_t = -1$ | $\Delta > 0$ çarpışma, $\Delta < 0$ kaybolma, $\Delta = 0$ yörüngeye kilitlenme; 2B radar + canlı $\Delta$ / $d-r$ barometresi |
| `03-integral-inisi` | **İntegral İnişi** | Riemann Toplamları, Belirli İntegral Alanı ($\int_0^T v(t)\,dt$), İşaretli vs Toplam Alan | Yanlış net alanda çakılma/havada kalma, düşük $n$'de sarsıntılı iniş; senkronize $a(t), v(t), h(t)$ grafikleri |
| `04-asimptot-sorfcusu` | **Asimptot Sörfçüsü** | Üstel ($a^x$), Logaritmik ($\ln(x-c)$), Tanım Kümesi, Dikey Asimptot, $y=x$ Ters Simetrisi, Uç Eğimi | Tanım sınırı dışında enerji duvarına çarpma; canlı asimptot limit tablosu + $y=x$ ters dönüşüm portalı |
| `05-isin-kanyonu` | **Işın Kanyonu** | Türevin Geometrik Yorumu ($m_t = f'(x_0)$), Normal ($m_n = -1/f'$), Ekstremum ($L'(x)=0$) | Yanlış eğimde ışın kaybolur, doğru teğet/normal ve ekstremumda kristaller yanar; değme noktası optik mikroskobu |

Her klasör ayrı bir `vercel --prod --yes` komutuyla `woffluons-projects` ekibi altında bağımsız URL olarak yayına alınacaktır.

---

## 5. 7 Sayfalık `visual-explainer` Öğretmen Sunum PDF'i Planı

- **Dosya Yolu:** `output/pdf/ayt-proje-teklifleri.pdf` (A4 dikey, 7 tam sayfa, metinler seçilebilir vektör, diyagramlar ve QR kodlar inline vektör `<svg>`).
- **Sayfa 1 — Sorun, Çözüm ve Canlı Erişim:** Klasik soru bankası ezberinin yarattığı kavramsal boşluk → 5 canlı MVP yaklaşımı → 5 projenin canlı Vercel URL tablosu.
- **Sayfa 2–6 — Her Proje İçin 1 Tam A4 Sayfası:**
  - Minimal başlık + tek cümlelik konsept
  - AYT kazanımları ve savunulacak formül bloğu
  - Büyük, yüksek kontrastlı renkli vektör SVG şeması (sistem mekaniği + mikroskop/geometrik kanıt çizimi)
  - 3 kademeli etkileşim akışı (`Keşif -> AYT Usta -> Denklem`)
  - Zayıf nokta, olası öğretmen itirazı ve somut çözüm yanıtı
  - Tıklanabilir canlı Vercel linki + vektör QR kodu
- **Sayfa 7 — Karşılaştırma Matrisi ve Öneri:** Matematiksel kapsam, 1 dönemde tamamlanabilirlik ve öğretmene önerilen 3 aday sıralaması.

---

## 6. Doğrulama Ölçütleri

1. Her bir `index.html` yerel ve canlı Vercel URL'si üzerinde headless Chromium (Playwright) ile açılarak konsol hatasız çalışma, WebGL/3B sahne çizimi, 2B mikroskop güncellemesi ve 3 kademenin tamamı (Keşif + AYT Usta + Denklem) doğrulanır.
2. PDF oluşturulduktan sonra sayfa metin bütünlüğü kontrol edilir ve her bir sayfa görsel olarak PNG'ye aktarılıp okunarak taşma, kırpılma veya okunaksız etiket olmadığı teyit edilir.
