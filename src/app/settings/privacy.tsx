import { StyleSheet, Text, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen, SectionHeader } from '@/components/yomyom';
import { colors, radii, spacing, typography } from '@/theme';
import { goBackOrHome } from '@/utils/navigation';

const sections = [
  { icon: '◎', title: 'Hangi verileri kullanıyoruz?', body: 'Günlük adım sayısı, adım hedefi, yaklaşık mesafe, aktif süre, yürüyüş serisi ve karakter ilerlemesi.' },
  { icon: '↗', title: 'Neden kullanıyoruz?', body: 'Yalnızca hedef ilerlemesini, brokoli ödüllerini, başarımları ve YomYom gelişimini hesaplamak için.' },
  { icon: '⌂', title: 'Nerede saklanıyor?', body: 'Bu sürümde yürüyüş ve oyun verileri cihazındaki uygulama alanında saklanır. Adımlar sensör veya sağlık kaynağından okunur.' },
  { icon: '◇', title: 'Paylaşıyor muyuz?', body: 'Adım ve sağlık verilerini reklam amacıyla kullanmıyor, satmıyor veya reklam şirketleriyle paylaşmıyoruz.' },
  { icon: '⌁', title: 'Ne kadar saklanıyor?', body: 'Hesabın cihazda kaldığı sürece saklanır. Hesap silme ekranından uygulama verilerini temizleyebilirsin.' },
];

export default function PrivacyRoute() {
  return (
    <Screen scroll>
      <AppHeader onBack={goBackOrHome} eyebrow='Verin senin' title='Gizlilik ve adım verisi' subtitle='YomYom yalnızca çalışması için gereken hareket verisini kullanır.' />
      <Card variant='tinted'><Text style={styles.promise}>Adımların satılmaz · Reklam profili oluşturulmaz · İzin vermeden okunmaz</Text></Card>
      <SectionHeader title='Açık ve kısa anlatım' />
      <View style={styles.list}>
        {sections.map((section) => (
          <Card key={section.title} variant='outlined' style={styles.item}>
            <View style={styles.icon}><Text style={styles.iconText}>{section.icon}</Text></View>
            <View style={styles.copy}><Text style={styles.title}>{section.title}</Text><Text style={styles.body}>{section.body}</Text></View>
          </Card>
        ))}
      </View>
      <Text style={styles.note}>Sağlık iznini cihaz ayarlarından istediğin zaman geri çekebilirsin. İzin kapatıldığında YomYom yeni adımlara erişmez.</Text>
      <PrimaryButton label='Anladım' onPress={goBackOrHome} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  promise: { ...typography.bodyStrong, color: colors.broccoliDark, textAlign: 'center' },
  list: { gap: spacing.md },
  item: { flexDirection: 'row', gap: spacing.md },
  icon: { width: 42, height: 42, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.broccoliMist },
  iconText: { ...typography.h3, color: colors.broccoli },
  copy: { flex: 1 },
  title: { ...typography.bodyStrong, color: colors.ink },
  body: { ...typography.body, color: colors.inkMuted, marginTop: spacing.xs },
  note: { ...typography.caption, color: colors.inkMuted, paddingVertical: spacing.xl, textAlign: 'center' },
});
