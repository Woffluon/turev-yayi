# Güvenlik Politikası (Security Policy)

## 1. İstemci Taraflı Sıfır-`eval` Ayrıştırıcı Güvenliği

Türev Yayı, kullanıcının girdiği parçalı fonksiyon ifadelerini (`f₁(x)`, `f(0)`, `f₂(x)`) JavaScript koduna dönüştürmez ve doğrudan çalıştırmaz:

- Tüm ifadeler `src/math/parser.ts` içindeki beyaz-listeli sözcük çözümleyici (lexer) ve özyinelemeli iniş (recursive-descent) AST ayrıştırıcısı (`parseMathExpression`) ile işlenir.
- `eval()`, `new Function()` veya dinamik betik yürütmesi kullanılmaz.
- Yalnızca sayısal sabitler (`.` ve `,` ondalık dönüşümü), `x` değişkeni, `e` / `pi` / `π` sabitleri, temel aritmetik operatörler (`+`, `-`, `*`, `/`, `^`), mutlak değer (`|...|`) ve beyaz-listedeki 9 matematik fonksiyonu (`sin`, `cos`, `tan`, `abs`, `sqrt`, `cbrt`, `ln`, `log`, `exp`) kabul edilir. Tanımlı liste dışındaki tüm ifadeler (ör. `alert(1)`) ayrıştırma aşamasında reddedilir.
- Sayısal ve türev değerlendirmesi `src/math/evaluator.ts` içinde tanımlı AST yürütücüsü ve Dual-Number Automatic Differentiation üzerinden yapılır.
- Formül gösterimi (`src/ui/FormulaDisplay.tsx`), yalnızca AST/LaTeX biçimlendiricisinden (`src/math/latex.ts`) geçen ifadeleri `katex.renderToString` (`throwOnError: false`, `strict: 'ignore'`) ile işler.

---

## 2. Sıfır Kişisel Veri, Sıfır Depolama ve Çevrimdışı Politikası

- Uygulama tamamen istemci taraflıdır; sunucu veritabanı, kullanıcı hesabı veya kimlik doğrulama sistemi içermez.
- `localStorage`, `sessionStorage`, çerez (cookie) veya üçüncü taraf izleme betiği kullanılmaz (`src/store/useAppStore.test.ts` tarafından doğrulanır).
- Öğrenci tahminleri, seçilen fonksiyonlar ve simülasyon durumu yalnızca aktif tarayıcı belleğinde (RAM) tutulur ve sekme kapatıldığında silinir.
- Çalışma zamanında harici CDN, yazı tipi sunucusu veya üçüncü taraf ağ isteği yapılmaz (`tests/e2e/smartboard.spec.ts` tarafından doğrulanır).

---

## 3. Güvenlik Açığı Bildirimi

AST ayrıştırıcısında beklenmeyen kod yürütme riski, KaTeX/DOM işleme kaynaklı XSS vektörü veya bağımlılık zafiyeti tespit ederseniz:

1. Açığı herkese açık GitHub Issue veya Pull Request olarak **paylaşmayın**.
2. Depo (`Woffluon/turev-yayi`) üzerinden **GitHub Security Advisories** ("Report a vulnerability") aracılığıyla özel bildirim oluşturun veya doğrudan proje sahibiyle iletişime geçin.
3. Bildirimde şu bilgileri ekleyin:
   - Etkilenen dosya veya modül
   - Yeniden üretme adımları veya örnek girdi
   - Beklenen davranış ile gözlemlenen davranışın farkı
