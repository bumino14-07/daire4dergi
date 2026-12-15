# Daire4

İletişim sayfası dahil 10. sürüm. Site statik HTML, CSS ve JavaScript kullanıyor.

## Mac'te çalıştırma

Terminal'de bu dosyanın bulunduğu Daire4 klasörüne geçin ve şu komutu çalıştırın.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Tarayıcıda http://127.0.0.1:8000/ adresini açın. Sunucuyu durdurmak için Ctrl+C kullanın. Bağlantılar kök dizinden başladığı için HTML dosyasını çift tıklamak yerine yerel sunucuyu kullanın.

## Düzenleme

- layout.html ana şablonu, menüyü, alt bandı ve ana sayfa bölümlerini içerir.
- build.py sayfaları oluşturur. İletişim metni, etkinlik ayrıntıları, sarmal ve yayın sayfaları burada düzenlenir.
- dist/style.css tasarımı, dist/site.js sarmalın hareketini ve 3D dergi etkileşimini kontrol eder.
- dist/yazilar.json iki örnek yazıyı içerir. Sayı ve ay bilgileri Aralık 2026 için sabittir. Yeni sayı eklerken build.py ve layout.html metinlerini de güncelleyin.
- logo.svg orijinal logodur. Açık ve koyu sürümler derleme sırasında oluşturulur.

Şablon, logo veya yazılarda değişiklik yapınca Daire4 klasöründe şu komutu çalıştırın.

```sh
python3 build.py
```

Python 3.9 veya üzeri yeterlidir. Ek paket gerekmez. Oluşturulan HTML dosyalarının üzerine yazılır. dist klasörünü silmeyin, görseller, yazı tipleri, CSS, JS ve yazı verileri burada tutulur.

## Yayınlama

Statik barındırmada yayın dizini olarak dist seçin veya dist içeriğini alan adının kök dizinine yükleyin. Yönetim paneli ya da veritabanı yoktur. Instagram, e-posta ve web sitesi bağlantıları harici adreslere gider.
