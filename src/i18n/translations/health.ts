const backgroundExplanation = [
  'We can use Android Health Connect for steps taken while the app is closed',
  'and for previous days. This requires separate consent and can be revoked',
  'in Health Connect at any time.',
].join(' ');
const permissionNote = [
  'You can revoke health permission from device settings at any time.',
  'When permission is off, the app cannot access new steps.',
].join(' ');

export const healthTranslations: Record<string, string> = {
  [backgroundExplanation]: [
    'Uygulama açık değilken atılan adımlar ve geçmiş günler için Android',
    'Health Connect kaydını kullanabiliriz. Bu, hareket izninden ayrı bir',
    'onaydır ve istediğin zaman Health Connect üzerinden geri alabilirsin.',
  ].join(' '),
  [permissionNote]: [
    'Sağlık iznini cihaz ayarlarından istediğin zaman geri çekebilirsin.',
    'İzin kapatıldığında uygulama yeni adımlara erişmez.',
  ].join(' '),
  'Health Connect is not installed or needs to be updated.': 'Health Connect kurulu değil ya da güncellenmesi gerekiyor.',
  'Open Health Connect in Play Store': 'Play Store’da Health Connect’i aç',
  'This device does not support Health Connect.': 'Bu cihaz Health Connect desteklemiyor.',
  'Connected to Health Connect.': 'Health Connect bağlantısı kuruldu.',
  'Open Health Connect settings': 'Health Connect ayarlarını aç',
  'Connect to Health Connect': 'Health Connect’e bağlan',
  'I understand': 'Anladım',
};
