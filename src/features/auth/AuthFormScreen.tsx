import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen } from '@/components/yomyom';
import { useI18n } from '@/i18n';
import { radii, spacing, typography, useAppTheme, type AppColors } from '@/theme';

export type AuthMode = 'login' | 'register' | 'forgot';
export interface AuthValues { name: string; email: string; password: string }
export interface AuthFormScreenProps {
  mode: AuthMode;
  loading?: boolean;
  error?: string | null;
  /** Hata değil ama bildirilmesi gereken sonuç (örn. "e-postanı onayla"). */
  notice?: string | null;
  onSubmit: (values: AuthValues) => Promise<void> | void;
}

const copy = {
  login: ['Welcome back', 'Continue your walk where you left off', 'Your steps and goals are waiting for you.', 'Log in'],
  register: ['First step', 'Start tracking your walks', 'Choose your goal and follow your progress regularly.', 'Create account'],
  forgot: ['Password help', 'Let’s reset your password', 'Enter the email address you use for your account.', 'Send link'],
} as const;

export function AuthFormScreen({ mode, loading, error, notice, onSubmit }: AuthFormScreenProps) {
  const { colors } = useAppTheme();
  const { t, localizeError } = useI18n();
  const styles = createStyles(colors);
  const [values, setValues] = useState<AuthValues>({ name: '', email: '', password: '' });
  const [submitted, setSubmitted] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [eyebrowKey, titleKey, subtitleKey, buttonKey] = copy[mode];
  const emailValid = /\S+@\S+\.\S+/.test(values.email.trim());
  const valid = emailValid && (mode === 'forgot' || values.password.length >= 6) && (mode !== 'register' || values.name.trim().length >= 2);

  const submit = async () => {
    setSubmitted(true);
    if (!valid) {
      setLocalError(t('Check the fields. Your password must be at least 6 characters.'));
      return;
    }
    setLocalError(null);
    await onSubmit(values);
  };

  const openAlternate = () => {
    if (mode === 'login') router.push('/register');
    if (mode === 'register') router.push('/login');
  };

  return (
    <Screen scroll>
      <View style={styles.top}>
        <Pressable accessibilityLabel={t('Back')} accessibilityRole='button' onPress={() => router.back()} style={styles.back}>
          <Text style={styles.backText}>{t('Back')}</Text>
        </Pressable>
        <Text style={styles.brand}>YomYom</Text>
      </View>
      <AppHeader eyebrow={t(eyebrowKey)} title={t(titleKey)} subtitle={t(subtitleKey)} />
      <Card style={styles.card}>
        {mode === 'register' ? (
          <Field label={t('Name')} value={values.name} onChangeText={(name) => setValues({ ...values, name })} />
        ) : null}
        <Field isEmail label={t('Email')} value={values.email} onChangeText={(email) => setValues({ ...values, email })} />
        {mode !== 'forgot' ? (
          <Field label={t('Password')} value={values.password} secureTextEntry onChangeText={(password) => setValues({ ...values, password })} />
        ) : null}
        {mode === 'login' ? (
          <Pressable accessibilityRole='link' onPress={() => router.push('/forgot-password')}>
            <Text style={styles.linkRight}>{t('I forgot my password')}</Text>
          </Pressable>
        ) : null}
        {submitted && (localError || error) ? <Text style={styles.error}>{localError ?? localizeError(error ?? '')}</Text> : null}
        <PrimaryButton disabled={!valid} label={t(buttonKey)} loading={loading} onPress={() => void submit()} size='large' />
        {notice ? <Text style={styles.success}>{localizeError(notice)}</Text> : null}
      </Card>
      {mode !== 'forgot' ? (
        <Footer
          text={mode === 'login' ? t('Don’t have an account yet') : t('Already have an account')}
          link={mode === 'login' ? t('Create account') : t('Log in')}
          onPress={openAlternate}
        />
      ) : null}
    </Screen>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  secureTextEntry?: boolean;
  isEmail?: boolean;
}

function Field({ label, value, onChangeText, secureTextEntry, isEmail = false }: FieldProps) {
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const styles = createStyles(colors);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={isEmail ? 'none' : 'sentences'}
        autoComplete={isEmail ? 'email' : secureTextEntry ? 'current-password' : 'name'}
        keyboardType={isEmail ? 'email-address' : 'default'}
        onChangeText={onChangeText}
        placeholder={t('Enter {field}', { field: label })}
        placeholderTextColor={colors.inkFaint}
        secureTextEntry={secureTextEntry}
        style={styles.input}
        value={value}
      />
    </View>
  );
}

function Footer({ text, link, onPress }: { text: string; link: string; onPress: () => void }) {
  const { colors } = useAppTheme();
  const styles = createStyles(colors);
  return (
    <View style={styles.footer}>
      <Text style={styles.footerText}>{text}</Text>
      <Pressable accessibilityRole='link' onPress={onPress}><Text style={styles.link}>{link}</Text></Pressable>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  top: {
    minHeight: 74,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  back: {
    minWidth: 54,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
  },
  backText: { ...typography.label, color: colors.ink },
  brand: { ...typography.h3, color: colors.brandGreenDark },
  card: { gap: spacing.lg, marginTop: spacing.md },
  field: { gap: spacing.sm },
  label: { ...typography.label, color: colors.ink },
  input: {
    ...typography.body,
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    color: colors.ink,
    paddingHorizontal: spacing.lg,
  },
  linkRight: { ...typography.label, color: colors.brandGreenDark, textAlign: 'right' },
  error: {
    ...typography.caption,
    color: colors.rose,
    backgroundColor: colors.peachLight,
    padding: spacing.md,
    borderRadius: radii.sm,
  },
  success: { ...typography.caption, color: colors.brandGreenDark, textAlign: 'center' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  footerText: { ...typography.body, color: colors.inkMuted },
  link: { ...typography.bodyStrong, color: colors.brandGreenDark },
});
