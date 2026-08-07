import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen, SectionHeader } from '@/components/yomyom';
import { useI18n } from '@/i18n';
import { useSettingsStore } from '@/stores';
import {
  getHealthConnectStepAdapter,
  requestHealthConnectPermission,
  type HealthConnectAvailability,
  type StepPermissionState,
} from '@/services/stepTracking';
import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';
import { goBackOrHome } from '@/utils/navigation';

const HEALTH_CONNECT_PACKAGE = 'com.google.android.apps.healthdata';
const PUBLIC_PRIVACY_POLICY_URL = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL?.trim();
const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim();
const HEALTH_CONNECT_EXPLANATION = [
  'We can use Android Health Connect for steps taken while the app is closed',
  'and for previous days. This requires separate consent and can be revoked',
  'in Health Connect at any time.',
].join(' ');
const HEALTH_PERMISSION_NOTE = [
  'You can revoke health permission from device settings at any time.',
  'When permission is off, the app cannot access new steps.',
].join(' ');

const sections = [
  { icon: '◎', title: 'What data do we use?', body: 'Your daily step count, step goal, approximate distance, active time, walking streak, and your account email address.' },
  { icon: '↗', title: 'Why do we use it?', body: 'Only to calculate goal progress, statistics, and achievements, and to let you log in to your account.' },
  { icon: '⌂', title: 'Where is it stored?', body: 'Your walking history, goals, and achievements are stored in the app area on your device. Account information is encrypted in Supabase; we never receive your password as plain text. Steps are read from the sensor or Health Connect.' },
  { icon: '◇', title: 'Do we share it?', body: 'We do not use, sell, or share step, health, or account data for advertising.' },
  { icon: '⌁', title: 'How long is it stored?', body: 'Account data is stored while your account exists. Walking data stays on this device until you delete the account or the app.' },
];

/**
 * Health Connect ayrı bir izin yüzeyi; onboarding'deki genel hareket izninin
 * içine gömülmez, kullanıcı burada ayrı bir açıklamayla bilinçli olarak açar.
 * Adaptör kayıtlı değilse (Expo Go, iOS, henüz dev build kurulmamış Android)
 * bölüm hiç gösterilmez — özellik o kanalda zaten yok.
 */
function useHealthConnectStatus() {
  const adapter = Platform.OS === 'android' ? getHealthConnectStepAdapter() : null;
  const [availability, setAvailability] = useState<HealthConnectAvailability | null>(null);
  const [permission, setPermission] = useState<StepPermissionState>('undetermined');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!adapter) return;
    const nextAvailability = await adapter.getAvailability();
    setAvailability(nextAvailability);
    if (nextAvailability === 'available') {
      setPermission(await adapter.getPermissionStatus());
    }
  }, [adapter]);

  useEffect(() => {
    if (!adapter) return;
    let cancelled = false;

    void adapter.getAvailability().then(async (nextAvailability) => {
      if (cancelled) return;
      setAvailability(nextAvailability);
      if (nextAvailability === 'available') {
        const nextPermission = await adapter.getPermissionStatus();
        if (!cancelled) setPermission(nextPermission);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [adapter]);

  const connect = async () => {
    setBusy(true);
    try {
      const status = await requestHealthConnectPermission();
      setPermission(status);
      if (status === 'granted') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } finally {
      setBusy(false);
      void refresh();
    }
  };

  return { adapter, availability, permission, busy, connect };
}

export default function PrivacyRoute() {
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const styles = createStyles(colors);
  const healthConnect = useHealthConnectStatus();
  const acceptPrivacyPolicy = useSettingsStore(
    (state) => state.acceptPrivacyPolicy,
  );

  return (
    <Screen scroll>
      <AppHeader onBack={goBackOrHome} eyebrow={t('Your data belongs to you')} title={t('Privacy and step data')} subtitle={t('The app only uses the motion data it needs to work.')} />
      <Card variant='tinted'><Text style={styles.promise}>{t('Your steps are not sold · No ad profile is created · Nothing is read without permission')}</Text></Card>
      <SectionHeader title={t('Clear and concise')} />
      <View style={styles.list}>
        {sections.map((section) => (
          <Card key={section.title} variant='outlined' style={styles.item}>
            <View style={styles.icon}><Text style={styles.iconText}>{section.icon}</Text></View>
            <View style={styles.copy}><Text style={styles.title}>{t(section.title)}</Text><Text style={styles.body}>{t(section.body)}</Text></View>
          </Card>
        ))}
      </View>
      {healthConnect.adapter ? (
        <>
          <SectionHeader title='Health Connect' />
          <Card variant='outlined' style={styles.healthConnectCard}>
            <Text style={styles.body}>{t(HEALTH_CONNECT_EXPLANATION)}</Text>
            {healthConnect.availability === 'not-installed' ? (
              <>
                <Text style={styles.healthConnectStatus}>{t('Health Connect is not installed or needs to be updated.')}</Text>
                <PrimaryButton
                  label={t('Open Health Connect in Play Store')}
                  onPress={() => void Linking.openURL(`market://details?id=${HEALTH_CONNECT_PACKAGE}`)}
                  variant='secondary'
                />
              </>
            ) : healthConnect.availability === 'unsupported' ? (
              <Text style={styles.healthConnectStatus}>{t('This device does not support Health Connect.')}</Text>
            ) : healthConnect.permission === 'granted' ? (
              <>
                <Text style={styles.healthConnectStatusGranted}>{t('Connected to Health Connect.')}</Text>
                <PrimaryButton label={t('Open Health Connect settings')} onPress={() => healthConnect.adapter?.openSettings?.()} variant='secondary' />
              </>
            ) : (
              <PrimaryButton
                label={t('Connect to Health Connect')}
                loading={healthConnect.busy}
                onPress={() => void healthConnect.connect()}
              />
            )}
          </Card>
        </>
      ) : null}
      <Text style={styles.note}>{t(HEALTH_PERMISSION_NOTE)}</Text>
      {PUBLIC_PRIVACY_POLICY_URL ? (
        <PrimaryButton
          label={t('Open public privacy policy')}
          onPress={() => void Linking.openURL(PUBLIC_PRIVACY_POLICY_URL)}
          variant='secondary'
        />
      ) : null}
      {SUPPORT_EMAIL ? (
        <PrimaryButton
          label={t('Contact privacy support')}
          onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
          variant='ghost'
        />
      ) : null}
      <PrimaryButton
        label={t('Request account deletion')}
        onPress={() => router.push('/account-deletion')}
        variant='secondary'
      />
      <PrimaryButton
        label={t('I understand')}
        onPress={() => {
          acceptPrivacyPolicy();
          goBackOrHome();
        }}
      />
    </Screen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  promise: { ...typography.bodyStrong, color: colors.brandGreenDark, textAlign: 'center' },
  list: { gap: spacing.md },
  item: { flexDirection: 'row', gap: spacing.md },
  icon: { width: 42, height: 42, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandGreenMist },
  iconText: { ...typography.h3, color: colors.brandGreen },
  copy: { flex: 1 },
  title: { ...typography.bodyStrong, color: colors.ink },
  body: { ...typography.body, color: colors.inkMuted, marginTop: spacing.xs },
  healthConnectCard: { gap: spacing.md },
  healthConnectStatus: { ...typography.label, color: colors.inkMuted },
  healthConnectStatusGranted: { ...typography.label, color: colors.brandGreenDark },
  note: { ...typography.caption, color: colors.inkMuted, paddingVertical: spacing.xl, textAlign: 'center' },
});
