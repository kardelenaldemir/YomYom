import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, Screen, YomYomCharacter } from '@/components/yomyom';
import { colors, radii, spacing, typography } from '@/theme';

export type AuthMode = 'login' | 'register' | 'forgot';
export interface AuthValues { name: string; email: string; password: string }
export interface AuthFormScreenProps {
  mode: AuthMode;
  loading?: boolean;
  error?: string | null;
  onSubmit: (values: AuthValues) => Promise<void> | void;
}

const copy = {
  login: ['Yeniden merhaba', 'Yürüyüşe kaldığın yerden devam et', 'Adımların ve YomYom’un seni bekliyor.', 'Giriş yap'],
  register: ['İlk adım', 'YomYom ile yürümeye başla', 'Hedefini seç, yürüdükçe birlikte gelişin.', 'Hesap oluştur'],
  forgot: ['Şifre yardımı', 'Şifreni birlikte yenileyelim', 'Hesabında kullandığın e-posta adresini yaz.', 'Bağlantıyı gönder'],
} as const;

export function AuthFormScreen({ mode, loading, error, onSubmit }: AuthFormScreenProps) {
  const [values, setValues] = useState<AuthValues>({ name: '', email: '', password: '' });
  const [submitted, setSubmitted] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [eyebrow, title, subtitle, button] = copy[mode];
  const emailValid = /\S+@\S+\.\S+/.test(values.email.trim());
  const valid = emailValid && (mode === 'forgot' || values.password.length >= 6) && (mode !== 'register' || values.name.trim().length >= 2);

  const submit = async () => {
    setSubmitted(true);
    if (!valid) {
      setLocalError('Alanları kontrol et. Şifren en az 6 karakter olmalı.');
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
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Text style={styles.backText}>Geri</Text>
        </Pressable>
        <YomYomCharacter level={1} state='waving' size={72} />
      </View>
      <AppHeader eyebrow={eyebrow} title={title} subtitle={subtitle} />
      <Card style={styles.card}>
        {mode === 'register' ? (
          <Field label='Adın' value={values.name} onChangeText={(name) => setValues({ ...values, name })} />
        ) : null}
        <Field label='E-posta' value={values.email} onChangeText={(email) => setValues({ ...values, email })} />
        {mode !== 'forgot' ? (
          <Field label='Şifre' value={values.password} secureTextEntry onChangeText={(password) => setValues({ ...values, password })} />
        ) : null}
        {mode === 'login' ? (
          <Pressable onPress={() => router.push('/forgot-password')}>
            <Text style={styles.linkRight}>Şifremi unuttum</Text>
          </Pressable>
        ) : null}
        {submitted && (localError || error) ? <Text style={styles.error}>{localError ?? error}</Text> : null}
        <PrimaryButton disabled={!valid} label={button} loading={loading} onPress={() => void submit()} size='large' />
        {mode === 'forgot' && submitted && !localError ? <Text style={styles.success}>Adres kayıtlıysa bağlantı gönderildi.</Text> : null}
      </Card>
      {mode !== 'forgot' ? (
        <Footer
          text={mode === 'login' ? 'Henüz hesabın yok' : 'Zaten hesabın var'}
          link={mode === 'login' ? 'Hesap oluştur' : 'Giriş yap'}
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
}

function Field({ label, value, onChangeText, secureTextEntry }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        autoCapitalize={label === 'E-posta' ? 'none' : 'sentences'}
        keyboardType={label === 'E-posta' ? 'email-address' : 'default'}
        onChangeText={onChangeText}
        placeholder={`${label} yaz`}
        placeholderTextColor={colors.inkFaint}
        secureTextEntry={secureTextEntry}
        style={styles.input}
        value={value}
      />
    </View>
  );
}

function Footer({ text, link, onPress }: { text: string; link: string; onPress: () => void }) {
  return (
    <View style={styles.footer}>
      <Text style={styles.footerText}>{text}</Text>
      <Pressable onPress={onPress}><Text style={styles.link}>{link}</Text></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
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
  linkRight: { ...typography.label, color: colors.broccoliDark, textAlign: 'right' },
  error: {
    ...typography.caption,
    color: '#A73737',
    backgroundColor: '#FFE8E8',
    padding: spacing.md,
    borderRadius: radii.sm,
  },
  success: { ...typography.caption, color: colors.broccoliDark, textAlign: 'center' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  footerText: { ...typography.body, color: colors.inkMuted },
  link: { ...typography.bodyStrong, color: colors.broccoliDark },
});
