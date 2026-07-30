# YomYom karakter gelişim sistemi

## Gün kapanışı

Karakter `bodyStage: 0` ile başlar ve `-7...+7` sınırları içinde kalır. Bugün hiçbir zaman hesaplanmaz; yalnızca kapanmış tarihler işlenir.

- `finalStepCount >= dailyStepGoal`: aşama `+1`
- `finalStepCount < dailyStepGoal`: aşama `-1`
- Güvenilir kayıt yok: `unknown`, aşama değişmez
- Kayıt kimliği: `${userId}:${date}`

`src/domain/bodyProgression.ts` saf ve test edilebilir karar motorudur. Uygulama yeni gün için hydrate olduğunda veya geçmiş sağlık verisi geldiğinde `characterStore.processClosedDays` çağrılır. `lastBodyUpdateDate` sonrasından devam edilir; daha önce oluşturulmuş kimlikler tekrar işlenmez. Böylece tekrar senkronizasyonu ve cihaz saatinin geri alınması çift değişim üretmez.

Her `DailyBodyProgress` belgesi tarih, hedef, son adım, önceki/yeni aşama, sonuç ve işlenme zamanını içerir. Hedef toleransı mimaride parametre olarak vardır; varsayılan değer tam `%100`dür.

## Katmanlı renderer

`CharacterRenderer` tek bir animasyon rig'i içinde şu sırayı kullanır:

1. sırt aksesuarı ve kuyruk
2. gövde, kollar ve bacaklar
3. ayakkabı, alt, üst veya tam beden kostüm
4. yüz, gözlük ve yüz aksesuarı
5. brokoli başı, şapka ve el aksesuarı

Gövde ile bütün kıyafetler aynı dönüşüm matrisinde hareket ettiği için yürürken, dönerken ve dönüşüm animasyonunda birbirinden kopmaz. Mevcut uygulama code-native çizim kullanır. `src/config/characterBodies.ts` içindeki 15 bağımsız gövde slotu ve her mağaza ürünündeki 15 `bodyVariants` girdisi, son PNG/Rive/Spine çizimlerine geçerken oyun durumunun değişmemesini sağlar.

`src/config/characterVisuals.ts`, gövde genişliğinden bağımsız brokoli taç geometrisini ve kostüm görsel dillerini tanımlar. Yan brokoli başları `-7...+7` boyunca merkezden kademeli olarak uzaklaşır; eğik saplar app icon siluetindeki dallanmayı oluşturur. Tam beden kostümler ortak bir renkli kalıp yerine yürüyüş seti, eşofman, yağmurluk, gezgin, kampçı, süper kahraman, dinozor, arı ve pijama için ayrı code-native parçalardan çizilir.

Tam beden ürünler `hidesTop`, `hidesBottom` ve gerektiğinde `hidesShoes` kurallarıyla görünür katmanları yönetir. Eksik bir kıyafet varyantında en yakın aşama seçilir ve geliştirme modunda uyarı yazılır.

## Gardırop davranışı

Gardırop gerçek karakter kombinasyonunun yerel bir taslağını açar. Ürün dokunuşu anında önizleme yapar; döndürme, yakınlaştırma ve `-7...+7` beden önizlemesi kalıcı durumu değiştirmez.

- Satın alınmış ürün kaydedilebilir.
- Satın alınmamış ürün yalnızca denenebilir; kaydetme devre dışıdır.
- Seçili katman veya bütün katmanlar çıkarılabilir.
- Son kayda dön, taslağı kayıtlı kombinasyona geri getirir.
- Kombinasyonu kaydet, envanter ve karakter store'unu tek işlemde günceller.

## Firebase bağlantısı

Uygulama varsayılan olarak offline AsyncStorage ile çalışır. Firebase SDK ve proje kimlik bilgileri bilinçli olarak domain katmanına gömülmemiştir. Gerçek projede `setCharacterSyncAdapter(createFirestoreCharacterSyncAdapter(client))` çağrısıyla `getDoc`/`setDoc` sarmalayıcısı verilir.

Adaptör şu yolları kullanır:

- `users/{uid}/characters/yomyom`: güncel karakter ve kombinasyon
- `users/{uid}/bodyProgress/{date}`: günlük, tekil ilerleme belgesi
- `users/{uid}/characterState/bodyProgress`: hızlı hydrate için yerel görünümün uzak anlık görüntüsü

Uzak servis geçici olarak kapalıysa yerel kayıt yetkili kalır ve uygulama çalışmaya devam eder. Firebase yapılandırıldığında açılışta daha yeni `updatedAt` değerine sahip profil hydrate edilir.

## Kontrol listesi

```bash
npm run typecheck
npm run lint
npm test
```

Test paketi; yedi başarıda `+7`, yedi kaçırmada `-7`, karışık seri, `%99`, bilinmeyen gün, aynı günü tekrar işleme, 15 kıyafet varyantı ve tam beden görünürlük kurallarını kapsar.
