# Türev Yayı — Marka ve Logo Kullanım Kılavuzu

**Türev Yayı** işareti (**Yaylı T**), iki simetrik ray yayının `x = 0` köprü tabliyesinde kesintisiz birleşerek oluşturduğu özgün geometrik `T` formudur. Tüm dosyalar `viewBox="0 0 256 256"` ızgarasında yalnızca vektör yollarıyla üretilmiştir; dış font, `<text>`, `<image>`, `<filter>` veya betik içermez.

---

## 1. Varlık Seti

| Dosya | Kullanım Alanı | Boyut / Izgara | Renkler |
|---|---|---|---|
| `logo-mark.svg` | Üst gezinme çubuğu (`64px` bar) ve açık zeminli başlıklar | `256×256` (`32×32` gösterim) | `#000000`, `#28b5f6` |
| `logo-mark-mono.svg` | Tek renk baskı, filigran ve yüksek kontrast şablonlar | `256×256` (`>= 24px`) | `#000000` |
| `favicon.svg` | Tarayıcı sekmesi, yer imi ve uygulama ikonu (`16px` optimize) | `256×256` (`16px–64px`) | `#000000`, `#ffffff`, `#28b5f6` |

> **Küçük Boyut Kuralı:** `16px` boyutta kontrastın korunması için `favicon.svg` dosyasında işaret `#000000` yuvarlatılmış kare (`rx="56"`) zemin üzerinde `#ffffff` ve `#28b5f6` kollarıyla yer alır.

---

## 2. Renk Paleti (Türev Yayı Tasarım Sistemi)

| Rol | HEX | Kullanım Kuralı |
|---|---|---|
| **Mürekkep (Ana Renk)** | `#000000` | Sol yay kolu, tek renk işaret, favicon zemini |
| **Cyan Vurgu** | `#28b5f6` | Sağ yay kolu (türev ve eklem vurgusu) |
| **Kanvas (Zemin)** | `#ffffff` | Açık arayüz zemini ve `favicon.svg` içindeki sol kol |
| **Stüdyo Atmosferi (Opsiyonel Zemin)** | `#f3f9fe` | 3B stüdyo ve açık mavi arka plan üzerinde `logo-mark.svg` |

- Marka işaretine gölge, bulanıklık (`blur`), gradyan veya dış çizgi (`stroke`) eklenmez.
- Koyu (`#000000`) zeminlerde `logo-mark.svg` yerine `favicon.svg` tercih edilir.

---

## 3. Boşluk Payı ve Minimum Boyut

- **Minimum Boyut:**
  - `logo-mark.svg` ve `logo-mark-mono.svg`: **24×24 px** (önerilen üst bar boyutu: **32×32 px**; mutlak alt sınır: **16×16 px**).
  - `favicon.svg`: **16×16 px** ve üzeri.
- **Boşluk Payı (Clear Space):**
  - İşaretin dört kenarında kendi genişliğinin en az **%25'i** kadar (örneğin `32px` ikonda her yönden en az `8px`) boş alan bırakılır.
  - Üst barda kelime işareti (`Türev Yayı`) ile yan yana kullanımda aradaki yatay boşluk en az `10px` tutulur.

---

## 4. Hatalı Kullanım

- İşaretin en-boy oranını (`1:1`) bozarak yatay veya dikey esnetme.
- Ortadaki `x = 0` tonoz yarığını kapatma veya iki kolun kalınlığını değiştirme.
- Palet dışından renk atama ya da `#28b5f6` vurguyu düşük kontrastlı zeminlere koyma.
- Sembolün boşluk payı alanına metin, kenarlık veya rozet yerleştirme.
