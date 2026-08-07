import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, BroccoliMascot, Card, PrimaryButton, ProgressBar, Screen } from '@/components/yomyom';
import type { ActivityLevel } from '@/domain';
import { useI18n } from '@/i18n';
import { useSettingsStore, useStepStore } from '@/stores';
import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';

const activityOptions: { value: ActivityLevel; title: string; detail: string }[] = [
  { value: 'veryLow', title: 'I walk very little', detail: 'A small and comfortable start' },
  { value: 'occasional', title: 'I walk occasionally', detail: 'Short walks spread throughout the day' },
  { value: 'regular', title: 'I walk regularly', detail: 'A balanced goal that matches my rhythm' },
  { value: 'veryActive', title: 'I’m very active', detail: 'A goal that keeps me moving' },
];

const goalOptions = [2_000, 4_000, 6_000, 8_000, 10_000];

export interface OnboardingScreenProps { onComplete: () => void }

export function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const styles = createStyles(colors);
  const [step, setStep] = useState(0);
  const [customGoal, setCustomGoal] = useState('');
  const [permissionAsked, setPermissionAsked] = useState(false);
  const permission = useStepStore((state) => state.permissionStatus);
  const requestPermission = useStepStore((state) => state.requestStepPermission);
  const activityLevel = useSettingsStore((state) => state.activityLevel);
  const dailyGoal = useSettingsStore((state) => state.dailyGoal);
  const setActivityLevel = useSettingsStore((state) => state.setActivityLevel);
  const setDailyGoal = useSettingsStore((state) => state.setDailyGoal);

  const next = () => {
    void Haptics.selectionAsync();
    if (step < 3) setStep((value) => value + 1);
  };
  const finish = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onComplete();
  };

  return (
    <Screen scroll>
      <ProgressBar value={step + 1} max={4} valueLabel={`${step + 1}/4`} />
      {step > 0 ? <Pressable accessibilityRole='button' onPress={() => setStep((value) => value - 1)}><Text style={styles.back}>{t('Back')}</Text></Pressable> : null}
      {step === 0 ? <IntroStep onNext={next} /> : null}
      {step === 1 ? (
        <ActivityStep
          selected={activityLevel}
          onSelect={(value) => setActivityLevel(value, true)}
          onNext={next}
        />
      ) : null}
      {step === 2 ? (
        <GoalStep
          customGoal={customGoal}
          selected={dailyGoal}
          onCustomChange={setCustomGoal}
          onSelect={setDailyGoal}
          onNext={() => {
            if (customGoal) setDailyGoal(Number(customGoal));
            next();
          }}
        />
      ) : null}
      {step === 3 ? (
        <PermissionStep
          asked={permissionAsked}
          permission={permission}
          onAsk={async () => {
            setPermissionAsked(true);
            await requestPermission();
          }}
          onNext={finish}
        />
      ) : null}
    </Screen>
  );
}

function IntroStep({ onNext }: { onNext: () => void }) {
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const styles = createStyles(colors);
  return (
    <View style={styles.step}>
      <BroccoliMascot
        outfit='orange-active'
        stage='balanced'
        stageLabel={t('Balanced')}
        style={styles.introMascot}
        testID='onboarding-broccoli-mascot'
      />
      <AppHeader
        align='center'
        eyebrow={t('Make your walks visible')}
        title={t('Build your own rhythm with your steps')}
        subtitle={t('Track your real steps, choose your daily goal, and follow your progress with clear statistics.')}
      />
      <Card variant='tinted'><Text style={styles.note}>{t('There are no generic task lists here—only your walks, goals, and progress.')}</Text></Card>
      <PrimaryButton label={t('Let’s take the first step')} onPress={onNext} size='large' />
    </View>
  );
}

function ActivityStep({ selected, onSelect, onNext }: { selected: ActivityLevel; onSelect: (value: ActivityLevel) => void; onNext: () => void }) {
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const styles = createStyles(colors);
  return (
    <View style={styles.step}>
      <AppHeader eyebrow={t('A start that suits you')} title={t('How much do you walk these days?')} subtitle={t('We’ll suggest an achievable daily goal based on your answer.')} />
      <View style={styles.options}>
        {activityOptions.map((option) => (
          <Card accessibilityRole='radio' accessibilityState={{ checked: selected === option.value }} key={option.value} onPress={() => onSelect(option.value)} variant={selected === option.value ? 'tinted' : 'outlined'} padding='compact'>
            <Text style={styles.optionTitle}>{t(option.title)}</Text>
            <Text style={styles.optionDetail}>{t(option.detail)}</Text>
          </Card>
        ))}
      </View>
      <PrimaryButton label={t('Choose my goal')} onPress={onNext} />
    </View>
  );
}

interface GoalStepProps {
  selected: number;
  customGoal: string;
  onSelect: (goal: number) => void;
  onCustomChange: (goal: string) => void;
  onNext: () => void;
}

function GoalStep({ selected, customGoal, onSelect, onCustomChange, onNext }: GoalStepProps) {
  const { colors } = useAppTheme();
  const { locale, t } = useI18n();
  const styles = createStyles(colors);
  return (
    <View style={styles.step}>
      <AppHeader eyebrow={t('Your daily step goal')} title={t('Choose a number you can reach today')} subtitle={t('You can change this later from settings at any time.')} />
      <View style={styles.goalGrid}>
        {goalOptions.map((goal) => (
          <Pressable accessibilityLabel={`${goal.toLocaleString(locale)} ${t('steps')}`} accessibilityRole='radio' accessibilityState={{ checked: selected === goal && !customGoal }} key={goal} onPress={() => { onCustomChange(''); onSelect(goal); }} style={[styles.goal, selected === goal && !customGoal && styles.goalSelected]}>
            <Text style={styles.goalNumber}>{goal.toLocaleString(locale)}</Text>
            <Text style={styles.goalLabel}>{t('steps')}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>{t('Custom goal')}</Text>
        <TextInput accessibilityLabel={t('Custom goal')} keyboardType='number-pad' onChangeText={onCustomChange} placeholder={t('For example, 5500')} placeholderTextColor={colors.inkFaint} style={styles.input} value={customGoal} />
      </View>
      <PrimaryButton label={t('Continue with this goal')} onPress={onNext} />
    </View>
  );
}

interface PermissionStepProps {
  permission: string;
  asked: boolean;
  onAsk: () => Promise<void>;
  onNext: () => void;
}

function PermissionStep({ permission, asked, onAsk, onNext }: PermissionStepProps) {
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const styles = createStyles(colors);
  const granted = permission === 'granted';
  return (
    <View style={styles.step}>
      <AppHeader align='center' eyebrow={t('Motion and fitness permission')} title={t('Let’s read your steps securely')} subtitle={t('We need access to motion data to track your daily step count automatically.')} />
      <Card variant='outlined' style={styles.permissionCard}>
        <Text style={styles.permissionIcon}>{granted ? '✓' : '1 · 2 · 3'}</Text>
        <View style={styles.permissionCopy}>
          <Text style={styles.optionTitle}>{granted ? t('Permission granted') : t('Steps only come from a trusted source')}</Text>
          <Text style={styles.optionDetail}>{t('We do not use the data for advertising, and YomYom does not provide manual step editing.')}</Text>
        </View>
      </Card>
      <PrimaryButton label={t('Read privacy and step data details')} onPress={() => router.push('/privacy')} variant='secondary' />
      {!granted ? <PrimaryButton label={t('Allow step access')} onPress={() => void onAsk()} /> : null}
      {(granted || asked) ? <PrimaryButton label={granted ? t('Start walking') : t('Skip for now')} onPress={onNext} variant={granted ? 'primary' : 'ghost'} /> : null}
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  step: { flex: 1, gap: spacing.xl, paddingTop: spacing.lg },
  back: { ...typography.label, color: colors.brandGreenDark, paddingVertical: spacing.md },
  introMascot: { maxWidth: 300 },
  note: { ...typography.body, color: colors.brandGreenDark, textAlign: 'center' },
  options: { gap: spacing.md },
  optionTitle: { ...typography.bodyStrong, color: colors.ink },
  optionDetail: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  goalGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  goal: {
    width: '47%',
    minHeight: 86,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    backgroundColor: colors.paper,
  },
  goalSelected: { borderColor: colors.brandGreen, backgroundColor: colors.brandGreenMist, borderWidth: 2 },
  goalNumber: { ...typography.h2, color: colors.ink },
  goalLabel: { ...typography.caption, color: colors.inkMuted },
  field: { gap: spacing.sm },
  fieldLabel: { ...typography.label, color: colors.ink },
  input: {
    ...typography.body,
    minHeight: 54,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    color: colors.ink,
    paddingHorizontal: spacing.lg,
  },
  permissionCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  permissionIcon: { ...typography.h2, color: colors.brandGreen },
  permissionCopy: { flex: 1 },
});
