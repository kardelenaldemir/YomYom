import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen, YomYomCharacter } from '@/components/yomyom';
import { clearSecureSession } from '@/services/session';
import { useAchievementStore, useAuthStore, useCharacterStore, useInventoryStore, useNotificationStore, useRewardStore, useSettingsStore, useStepStore } from '@/stores';
import { colors, radii, spacing, typography } from '@/theme';
import { goBackOrHome } from '@/utils/navigation';

const storageKeys = ['auth', 'user', 'settings', 'character', 'steps', 'rewards', 'inventory', 'achievements', 'notifications'].map((name) => `yomyom:${name}`);

export default function DeleteAccountRoute() {
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const deleteAccount = useAuthStore((state) => state.deleteAccount);

  const removeEverything = async () => {
    setLoading(true);
    try {
      await deleteAccount();
      useCharacterStore.getState().reset();
      useStepStore.getState().reset();
      useRewardStore.getState().reset();
      useInventoryStore.getState().reset();
      useAchievementStore.getState().reset();
      useNotificationStore.getState().reset();
      useSettingsStore.getState().reset();
      await AsyncStorage.multiRemove(storageKeys);
      try { await clearSecureSession(); } catch { /* SecureStore web'de bulunmayabilir. */ }
      router.replace('/');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen scroll>
      <AppHeader onBack={goBackOrHome} eyebrow='Geri alınamaz işlem' title='Hesabı ve verileri sil' subtitle='Bu cihazdaki yürüyüş geçmişi, brokoliler, kostümler ve YomYom gelişimi kaldırılır.' />
      <Card variant='peach' style={styles.warning}>
        <YomYomCharacter level={1} state='tired' size={105} />
        <Text style={styles.warningText}>Silme işleminden sonra bu yerel verileri geri getiremeyiz.</Text>
      </Card>
      <Card variant='outlined' style={styles.list}>
        <Text style={styles.listTitle}>Silinecekler</Text>
        <Text style={styles.item}>• Günlük ve geçmiş adım kayıtları</Text>
        <Text style={styles.item}>• Brokoli bakiyesi ve ödül işlemleri</Text>
        <Text style={styles.item}>• Karakter, kostüm ve başarımlar</Text>
        <Text style={styles.item}>• Profil ve uygulama tercihleri</Text>
      </Card>
      <Text style={styles.prompt}>Onaylamak için SİL yaz</Text>
      <TextInput autoCapitalize='characters' onChangeText={setConfirmation} placeholder='SİL' style={styles.input} value={confirmation} />
      <PrimaryButton disabled={confirmation.trim().toLocaleUpperCase('tr-TR') !== 'SİL'} label='Hesabı kalıcı olarak sil' loading={loading} onPress={() => void removeEverything()} variant='danger' />
      <PrimaryButton label='Vazgeç' onPress={goBackOrHome} variant='ghost' />
    </Screen>
  );
}

const styles = StyleSheet.create({
  warning: { alignItems: 'center', gap: spacing.sm },
  warningText: { ...typography.bodyStrong, color: colors.ink, textAlign: 'center' },
  list: { gap: spacing.sm, marginVertical: spacing.xl },
  listTitle: { ...typography.h3, color: colors.ink },
  item: { ...typography.body, color: colors.inkMuted },
  prompt: { ...typography.label, color: colors.ink, marginBottom: spacing.sm },
  input: { ...typography.body, minHeight: 52, borderWidth: 1, borderColor: colors.rose, borderRadius: radii.md, backgroundColor: colors.white, paddingHorizontal: spacing.lg, color: colors.ink, marginBottom: spacing.xl },
});
