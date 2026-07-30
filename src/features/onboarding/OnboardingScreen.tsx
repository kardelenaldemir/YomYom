import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Card, PrimaryButton, ProgressBar, Screen, YomYomCharacter } from '@/components/yomyom';
import type { ActivityLevel } from '@/domain';
import { useAuthStore, useCharacterStore, useSettingsStore, useStepStore } from '@/stores';
import { colors, radii, spacing, typography } from '@/theme';

const activityOptions: { value: ActivityLevel; title: string; detail: string }[] = [
  { value: 'veryLow', title: 'Çok az yürüyorum', detail: 'Küçük ve rahat bir başlangıç' },
  { value: 'occasional', title: 'Ara sıra yürüyorum', detail: 'Gün içine yayılan kısa yürüyüşler' },
  { value: 'regular', title: 'Düzenli yürüyorum', detail: 'Ritmime uygun dengeli bir hedef' },
  { value: 'veryActive', title: 'Çok aktifim', detail: 'Beni hareketli tutacak bir hedef' },
];

const goalOptions = [2_000, 4_000, 6_000, 8_000, 10_000];

export interface OnboardingScreenProps { onComplete: () => void }

export function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const [step, setStep] = useState(0);
  const [customGoal, setCustomGoal] = useState('');
  const [characterName, setCharacterName] = useState('YomYom');
  const [permissionAsked, setPermissionAsked] = useState(false);
  const permission = useStepStore((state) => state.permissionStatus);
  const requestPermission = useStepStore((state) => state.requestStepPermission);
  const activityLevel = useSettingsStore((state) => state.activityLevel);
  const dailyGoal = useSettingsStore((state) => state.dailyGoal);
  const setActivityLevel = useSettingsStore((state) => state.setActivityLevel);
  const setDailyGoal = useSettingsStore((state) => state.setDailyGoal);
  const userId = useAuthStore((state) => state.user?.id) ?? 'local-user';
  const createCharacter = useCharacterStore((state) => state.createCharacter);

  const next = () => {
    void Haptics.selectionAsync();
    if (step < 4) setStep((value) => value + 1);
  };
  const finish = () => {
    createCharacter(userId, characterName);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onComplete();
  };

  return (
    <Screen scroll>
      <ProgressBar value={step + 1} max={5} valueLabel={`${step + 1}/5`} />
      {step > 0 ? <Pressable onPress={() => setStep((value) => value - 1)}><Text style={styles.back}>Geri</Text></Pressable> : null}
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
          onNext={next}
        />
      ) : null}
      {step === 4 ? (
        <CharacterStep name={characterName} onChangeName={setCharacterName} onFinish={finish} />
      ) : null}
    </Screen>
  );
}

function IntroStep({ onNext }: { onNext: () => void }) {
  return (
    <View style={styles.step}>
      <View style={styles.characterHero}><YomYomCharacter level={1} state='wakingUp' size={220} /></View>
      <AppHeader
        align='center'
        eyebrow='Yürüdükçe birlikte gelişin'
        title='Merhaba, ben YomYom!'
        subtitle='Attığın gerçek adımlar bana enerji verir; kostümleri ve sürprizleri birlikte açarız.'
      />
      <Card variant='tinted'><Text style={styles.note}>Burada genel görev listeleri yok. Sadece sen, yürüyüşlerin ve gelişen YomYom var.</Text></Card>
      <PrimaryButton label='İlk adımı atalım' onPress={onNext} size='large' />
    </View>
  );
}

function ActivityStep({ selected, onSelect, onNext }: { selected: ActivityLevel; onSelect: (value: ActivityLevel) => void; onNext: () => void }) {
  return (
    <View style={styles.step}>
      <AppHeader eyebrow='Sana uygun başlangıç' title='Şu sıralar ne kadar yürüyorsun?' subtitle='Yanıtına göre ulaşılabilir bir günlük hedef önereceğiz.' />
      <View style={styles.options}>
        {activityOptions.map((option) => (
          <Card key={option.value} onPress={() => onSelect(option.value)} variant={selected === option.value ? 'tinted' : 'outlined'} padding='compact'>
            <Text style={styles.optionTitle}>{option.title}</Text>
            <Text style={styles.optionDetail}>{option.detail}</Text>
          </Card>
        ))}
      </View>
      <PrimaryButton label='Hedefimi seç' onPress={onNext} />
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
  return (
    <View style={styles.step}>
      <AppHeader eyebrow='Günlük adım hedefin' title='Bugün ulaşabileceğin bir sayı seç' subtitle='Bunu daha sonra ayarlardan istediğin zaman değiştirebilirsin.' />
      <View style={styles.goalGrid}>
        {goalOptions.map((goal) => (
          <Pressable key={goal} onPress={() => { onCustomChange(''); onSelect(goal); }} style={[styles.goal, selected === goal && !customGoal && styles.goalSelected]}>
            <Text style={styles.goalNumber}>{goal.toLocaleString('tr-TR')}</Text>
            <Text style={styles.goalLabel}>adım</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>Özel hedef</Text>
        <TextInput keyboardType='number-pad' onChangeText={onCustomChange} placeholder='Örn. 5500' placeholderTextColor={colors.inkFaint} style={styles.input} value={customGoal} />
      </View>
      <PrimaryButton label='Bu hedefle devam et' onPress={onNext} />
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
  const granted = permission === 'granted';
  return (
    <View style={styles.step}>
      <View style={styles.characterHero}><YomYomCharacter level={1} state={granted ? 'happy' : 'walking'} size={180} /></View>
      <AppHeader align='center' eyebrow='Hareket ve fitness izni' title='Adımlarını güvenle okuyalım' subtitle='YomYom’un seninle birlikte gelişebilmesi için günlük adım sayına erişmemiz gerekiyor.' />
      <Card variant='outlined' style={styles.permissionCard}>
        <Text style={styles.permissionIcon}>{granted ? '✓' : '1 · 2 · 3'}</Text>
        <View style={styles.permissionCopy}>
          <Text style={styles.optionTitle}>{granted ? 'İzin verildi' : 'Adımlar yalnızca güvenilir kaynaktan gelir'}</Text>
          <Text style={styles.optionDetail}>Veriyi reklam amacıyla kullanmayız ve adım sayısı elle değiştirilemez.</Text>
        </View>
      </Card>
      {!granted ? <PrimaryButton label='Adım erişimine izin ver' onPress={() => void onAsk()} /> : null}
      {(granted || asked) ? <PrimaryButton label={granted ? 'Devam et' : 'Şimdilik atla'} onPress={onNext} variant={granted ? 'primary' : 'ghost'} /> : null}
    </View>
  );
}

function CharacterStep({ name, onChangeName, onFinish }: { name: string; onChangeName: (name: string) => void; onFinish: () => void }) {
  return (
    <View style={styles.step}>
      <View style={styles.characterHero}><YomYomCharacter level={1} state='dancing' size={210} /></View>
      <AppHeader align='center' eyebrow='Yol arkadaşın hazır' title='Karakterine bir isim ver' subtitle='Dilersen YomYom adını koruyabilirsin.' />
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>Karakter adı</Text>
        <TextInput maxLength={18} onChangeText={onChangeName} placeholder='YomYom' style={styles.input} value={name} />
      </View>
      <PrimaryButton disabled={!name.trim()} label='Yürüyüşe başla' onPress={onFinish} size='large' />
    </View>
  );
}

const styles = StyleSheet.create({
  step: { flex: 1, gap: spacing.xl, paddingTop: spacing.lg },
  back: { ...typography.label, color: colors.broccoliDark, paddingVertical: spacing.md },
  characterHero: { minHeight: 190, alignItems: 'center', justifyContent: 'center' },
  note: { ...typography.body, color: colors.broccoliDark, textAlign: 'center' },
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
  goalSelected: { borderColor: colors.broccoli, backgroundColor: colors.broccoliMist, borderWidth: 2 },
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
  permissionIcon: { ...typography.h2, color: colors.broccoli },
  permissionCopy: { flex: 1 },
});
