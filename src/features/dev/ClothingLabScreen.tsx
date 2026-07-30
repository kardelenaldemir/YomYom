import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';

import {
  CHARACTER_ANIMATION_NAMES,
  getAnimationClip,
} from '@/character/animations';
import { resolveExactBodyProfile } from '@/character/clothing';
import { buildCharacterRenderPlan } from '@/character/renderPlan';
import {
  BODY_STAGES,
  type BodyStage,
  type CharacterAnimationName,
} from '@/character/types';
import {
  AppHeader,
  Card,
  CharacterRenderer,
  Screen,
  type CharacterFacing,
} from '@/components/yomyom';
import { STORE_ITEMS } from '@/config/game';
import {
  CLOTHING_MANIFESTS_BY_ITEM_ID,
  CLOTHING_VALIDATION_BY_ITEM_ID,
  getClothingManifest,
} from '@/config/clothingCatalog';
import {
  EMPTY_EQUIPPED_ITEMS,
  equipStoreItem,
  getItemEquipmentCategory,
  normalizeEquippedItems,
  type EquippedItems,
  type StoreItem,
} from '@/domain';
import { useInventoryStore } from '@/stores';
import { colors, radii, spacing, typography } from '@/theme';

type PreviewMode = 'single' | 'equipped' | 'bare';
type AnimationSpeed = 0.25 | 0.5 | 1 | 2;
type DebugOption =
  | 'bones'
  | 'anchors'
  | 'slots'
  | 'mesh'
  | 'masks'
  | 'drawOrder'
  | 'overflow';

interface CriticalPose {
  id: string;
  label: string;
  progress: number;
}

const SPEEDS = [0.25, 0.5, 1, 2] as const satisfies readonly AnimationSpeed[];
const FACINGS = ['left', 'front', 'right'] as const satisfies readonly CharacterFacing[];
const DEBUG_OPTIONS = [
  ['bones', 'Kemikler'],
  ['anchors', 'Anchor noktaları'],
  ['slots', 'Slot sınırları'],
  ['mesh', 'Mesh noktaları'],
  ['masks', 'Occlusion maskeleri'],
  ['drawOrder', 'Draw order'],
  ['overflow', 'Taşma alanları'],
] as const satisfies readonly (readonly [DebugOption, string])[];

const CRITICAL_POSES: readonly CriticalPose[] = [
  { id: 'start', label: 'Başlangıç pozu', progress: 0 },
  { id: 'arm-extreme', label: 'En geniş kol hareketi', progress: 0.18 },
  { id: 'leg-extreme', label: 'En geniş bacak hareketi', progress: 0.32 },
  { id: 'bend', label: 'Eğilme anı', progress: 0.44 },
  { id: 'apex', label: 'Tepe noktası', progress: 0.56 },
  { id: 'landing', label: 'İniş pozu', progress: 0.7 },
  { id: 'turn', label: 'Dönüş pozu', progress: 0.84 },
  { id: 'end', label: 'Animasyon sonu', progress: 1 },
];

const ANIMATION_LABELS: Partial<Record<CharacterAnimationName, string>> = {
  idle: 'Bekleme',
  walking: 'Yürüme',
  running: 'Koşma',
  jumping: 'Zıplama',
  celebrating: 'Kutlama',
  dancing: 'Dans',
  sleeping: 'Uyuma',
  eatingBroccoli: 'Brokoli yeme',
  transforming: 'Dönüşüm',
  waving: 'El sallama',
  surprised: 'Şaşırma',
  tired: 'Yorgun',
  wakingUp: 'Uyanma',
  happy: 'Mutlu',
};

const LAB_FALLBACK_ITEM_ID =
  STORE_ITEMS.find((item) => getItemEquipmentCategory(item))?.id ?? '';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

function parseBodyStage(value: string | undefined): BodyStage {
  const parsed = Number(value);
  return BODY_STAGES.some((stage) => stage === parsed) ? (parsed as BodyStage) : 0;
}

function parseAnimation(value: string | undefined): CharacterAnimationName {
  return CHARACTER_ANIMATION_NAMES.some((name) => name === value)
    ? (value as CharacterAnimationName)
    : 'idle';
}

function parseSpeed(value: string | undefined): AnimationSpeed {
  const parsed = Number(value);
  return SPEEDS.some((speed) => speed === parsed)
    ? (parsed as AnimationSpeed)
    : 1;
}

function parseFacing(value: string | undefined): CharacterFacing {
  return FACINGS.some((facing) => facing === value)
    ? (value as CharacterFacing)
    : 'front';
}

function parsePreviewMode(value: string | undefined): PreviewMode {
  if (value === 'equipped' || value === 'bare') return value;
  return 'single';
}

function stageTestId(stage: BodyStage): string {
  if (stage < 0) return `neg-${Math.abs(stage)}`;
  if (stage > 0) return `pos-${stage}`;
  return 'zero';
}

function stageLabel(stage: BodyStage): string {
  return stage > 0 ? `+${stage}` : String(stage);
}

function itemLabel(item: StoreItem): string {
  const category = getItemEquipmentCategory(item);
  const prefix = category === 'top'
    ? 'Üst'
    : category === 'bottom'
      ? 'Alt'
      : category === 'fullBody'
        ? 'Tam beden'
        : category === 'shoes'
          ? 'Ayakkabı'
          : category === 'headwear'
            ? 'Baş'
            : 'Aksesuar';
  return `${prefix} · ${item.name}`;
}

function buildSingleItemEquipment(
  item: StoreItem | undefined,
  catalog: readonly StoreItem[],
): EquippedItems {
  if (!item) return normalizeEquippedItems(EMPTY_EQUIPPED_ITEMS);
  const result = equipStoreItem(
    normalizeEquippedItems(EMPTY_EQUIPPED_ITEMS),
    item,
    catalog,
  );
  return result.ok
    ? result.equipment
    : normalizeEquippedItems(EMPTY_EQUIPPED_ITEMS);
}

export function ClothingLabScreen() {
  const params = useLocalSearchParams<{
    item?: string | string[];
    combo?: string | string[];
    stage?: string | string[];
    animation?: string | string[];
    progress?: string | string[];
    speed?: string | string[];
    facing?: string | string[];
    zoom?: string | string[];
    debug?: string | string[];
  }>();
  const catalog = useInventoryStore((state) => state.storeItems);
  const equipped = useInventoryStore((state) => state.equipped);
  const wearableItems = useMemo(
    () => catalog.filter((item) => Boolean(getItemEquipmentCategory(item))),
    [catalog],
  );

  const [selectedItemId, setSelectedItemId] = useState(
    () => firstParam(params.item) ?? LAB_FALLBACK_ITEM_ID,
  );
  const [previewMode, setPreviewMode] = useState<PreviewMode>(
    () => parsePreviewMode(firstParam(params.combo)),
  );
  const [bodyStage, setBodyStage] = useState<BodyStage>(
    () => parseBodyStage(firstParam(params.stage)),
  );
  const [animation, setAnimation] = useState<CharacterAnimationName>(
    () => parseAnimation(firstParam(params.animation)),
  );
  const [animationSpeed, setAnimationSpeed] = useState<AnimationSpeed>(
    () => parseSpeed(firstParam(params.speed)),
  );
  const [paused, setPaused] = useState(true);
  const [progress, setProgress] = useState(() =>
    clamp(Number(firstParam(params.progress)) || 0, 0, 1),
  );
  const progressRef = useRef(progress);
  const [facing, setFacing] = useState<CharacterFacing>(
    () => parseFacing(firstParam(params.facing)),
  );
  const [zoom, setZoom] = useState(() =>
    clamp(Number(firstParam(params.zoom)) || 1, 0.75, 1.4),
  );
  const [debugOptions, setDebugOptions] = useState(() => {
    const enabled = new Set((firstParam(params.debug) ?? '').split(','));
    return {
      bones: enabled.has('bones'),
      anchors: enabled.has('anchors'),
      slots: enabled.has('slots'),
      mesh: enabled.has('mesh'),
      masks: enabled.has('masks'),
      drawOrder: enabled.has('drawOrder'),
      overflow: enabled.has('overflow'),
    };
  });

  const selectedItem = catalog.find((item) => item.id === selectedItemId);
  const equipment = useMemo(() => {
    if (previewMode === 'equipped') return normalizeEquippedItems(equipped);
    if (previewMode === 'bare') {
      return normalizeEquippedItems(EMPTY_EQUIPPED_ITEMS);
    }
    return buildSingleItemEquipment(selectedItem, catalog);
  }, [catalog, equipped, previewMode, selectedItem]);

  const manifest = getClothingManifest(selectedItemId);
  const bodyProfile = manifest
    ? resolveExactBodyProfile(manifest, bodyStage)
    : undefined;
  const validation = CLOTHING_VALIDATION_BY_ITEM_ID[selectedItemId];
  const clip = getAnimationClip(animation);
  const renderPlan = useMemo(
    () => buildCharacterRenderPlan({
      animationName: animation,
      bodyStage,
      equipment,
      manifestsById: CLOTHING_MANIFESTS_BY_ITEM_ID,
      progress,
    }),
    [animation, bodyStage, equipment, progress],
  );
  const attachmentsBySlot = useMemo(() => {
    const grouped = new Map<string, string[]>();
    for (const planAttachment of renderPlan.attachments) {
      const labels = grouped.get(planAttachment.slotName) ?? [];
      labels.push(`${planAttachment.attachment.id} → ${planAttachment.attachment.boneName}`);
      grouped.set(planAttachment.slotName, labels);
    }
    return grouped;
  }, [renderPlan.attachments]);
  const sortedAttachments = useMemo(
    () => [...renderPlan.attachments].sort((left, right) => left.layerOrder - right.layerOrder),
    [renderPlan.attachments],
  );

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    if (paused) return undefined;

    let lastTimestamp: number | undefined;
    let frameId = 0;
    const tick = (timestamp: number) => {
      const elapsed = lastTimestamp === undefined
        ? 0
        : Math.min(100, timestamp - lastTimestamp);
      lastTimestamp = timestamp;
      const next = progressRef.current + (elapsed * animationSpeed) / clip.durationMs;
      if (next >= 1 && !clip.loop) {
        progressRef.current = 1;
        setProgress(1);
        setPaused(true);
        return;
      }
      progressRef.current = clip.loop ? next % 1 : next;
      setProgress(progressRef.current);
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [animationSpeed, clip.durationMs, clip.loop, paused]);

  const selectAnimation = (nextAnimation: CharacterAnimationName) => {
    setAnimation(nextAnimation);
    setProgress(0);
    setPaused(true);
  };

  const selectCriticalPose = (direction: -1 | 1) => {
    const epsilon = 0.0001;
    const target = direction < 0
      ? [...CRITICAL_POSES]
          .reverse()
          .find((pose) => pose.progress < progress - epsilon) ?? CRITICAL_POSES[0]
      : CRITICAL_POSES.find((pose) => pose.progress > progress + epsilon) ?? CRITICAL_POSES.at(-1)!;
    setProgress(target.progress);
    setPaused(true);
  };

  const currentCriticalPose = CRITICAL_POSES.find(
    (pose) => Math.abs(pose.progress - progress) < 0.0001,
  );
  const toggleDebug = (key: DebugOption) => {
    setDebugOptions((current) => ({ ...current, [key]: !current[key] }));
  };
  const validationChecks = validation
    ? [
        ['15 beden profili', validation.hasAllBodyStages],
        ['Gerekli slotlar', validation.hasAllRequiredSlots],
        ['Gerekli kemikler', validation.hasAllRequiredBones],
        ['Gerekli anchor noktaları', validation.hasAllRequiredAnchors],
        ['Canonical animasyonlar', validation.hasAllRequiredAnimations],
        ['Mesh ağırlıkları', validation.hasValidMeshWeights],
        ['Mesh indeksleri', validation.hasValidMeshIndices],
        ['Asset kayıtları', validation.hasValidAssets],
        ['Occlusion kuralları', validation.hasValidOcclusionRules],
        ['Katman sırası', validation.hasValidLayerOrder],
        ['Görsel regresyon', validation.passedVisualTests],
      ] as const
    : [];

  return (
    <Screen scroll testID='clothing-lab-screen'>
      <AppHeader
        eyebrow='Yalnızca geliştirme ortamı'
        onBack={() => router.back()}
        subtitle='Rig, kıyafet profili ve animasyon pozlarını aynı deterministik sahnede incele.'
        title='Clothing Lab'
        trailing={<View style={styles.devBadge}><Text style={styles.devBadgeText}>DEV</Text></View>}
      />

      <Card testID='clothing-lab-preview-card' variant='peach' style={styles.previewCard}>
        <View style={styles.previewMeta}>
          <Text numberOfLines={1} style={styles.previewTitle} testID='clothing-lab-preview-title'>
            {previewMode === 'equipped'
              ? 'Kayıtlı kombin'
              : previewMode === 'bare'
                ? 'Çıplak rig'
                : selectedItem?.name ?? 'Ürün seçilmedi'}
          </Text>
          <Text style={styles.previewDetail} testID='clothing-lab-preview-state'>
            Beden {stageLabel(bodyStage)} · {animation} · %{Math.round(progress * 100)}
          </Text>
        </View>
        <View style={styles.rendererFrame} testID='clothing-lab-renderer-frame'>
          <CharacterRenderer
            animation={animation}
            animationProgress={progress}
            animationSpeed={animationSpeed}
            bodyStage={bodyStage}
            debugOptions={debugOptions}
            equipment={equipment}
            facing={facing}
            paused={paused}
            size={276}
            testID='clothing-lab-renderer'
            zoom={zoom}
          />
        </View>
      </Card>

      <LabSection title='Önizleme kaynağı'>
        <View style={styles.chipGrid}>
          <Chip active={previewMode === 'single'} label='Tek ürün' onPress={() => setPreviewMode('single')} testID='clothing-lab-combo-single' />
          <Chip active={previewMode === 'equipped'} label='Kayıtlı kombin' onPress={() => setPreviewMode('equipped')} testID='clothing-lab-combo-equipped' />
          <Chip active={previewMode === 'bare'} label='Çıplak rig' onPress={() => setPreviewMode('bare')} testID='clothing-lab-combo-bare' />
        </View>
        <ScrollView
          horizontal
          contentContainerStyle={styles.itemScroller}
          showsHorizontalScrollIndicator={false}
          testID='clothing-lab-item-list'>
          {wearableItems.map((item) => (
            <Pressable
              accessibilityRole='button'
              accessibilityState={{ selected: selectedItemId === item.id }}
              key={item.id}
              onPress={() => {
                setSelectedItemId(item.id);
                setPreviewMode('single');
              }}
              style={[styles.itemChip, selectedItemId === item.id && styles.itemChipActive]}
              testID={`clothing-lab-item-${item.id}`}>
              <Text numberOfLines={2} style={[styles.itemChipText, selectedItemId === item.id && styles.itemChipTextActive]}>
                {itemLabel(item)}
              </Text>
              <Text style={[styles.itemChipStatus, selectedItemId === item.id && styles.itemChipTextActive]}>
                {getClothingManifest(item.id) ? 'Manifest var' : 'Manifest eksik'}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </LabSection>

      <LabSection title='Beden aşaması'>
        <View style={styles.stageGrid} testID='clothing-lab-body-stages'>
          {BODY_STAGES.map((stage) => (
            <Chip
              active={bodyStage === stage}
              compact
              key={stage}
              label={stageLabel(stage)}
              onPress={() => {
                setBodyStage(stage);
                setPaused(true);
              }}
              testID={`clothing-lab-body-stage-${stageTestId(stage)}`}
            />
          ))}
        </View>
      </LabSection>

      <LabSection title='Animasyon'>
        <View style={styles.chipGrid} testID='clothing-lab-animations'>
          {CHARACTER_ANIMATION_NAMES.map((name) => (
            <Chip
              active={animation === name}
              key={name}
              label={ANIMATION_LABELS[name] ?? name}
              onPress={() => selectAnimation(name)}
              testID={`clothing-lab-animation-${name}`}
            />
          ))}
        </View>
        <View style={styles.playbackRow}>
          <Pressable
            accessibilityRole='button'
            onPress={() => {
              if (progress >= 1) setProgress(0);
              setPaused((current) => !current);
            }}
            style={[styles.playButton, !paused && styles.playButtonActive]}
            testID='clothing-lab-playback-toggle'>
            <Text style={[styles.playButtonText, !paused && styles.playButtonTextActive]}>
              {paused ? '▶ Oynat' : 'Ⅱ Duraklat'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole='button'
            onPress={() => {
              setProgress(0);
              setPaused(true);
            }}
            style={styles.secondaryButton}
            testID='clothing-lab-playback-restart'>
            <Text style={styles.secondaryButtonText}>↺ Başa al</Text>
          </Pressable>
        </View>
        <View style={styles.speedRow} testID='clothing-lab-speeds'>
          <Text style={styles.inlineLabel}>Hız</Text>
          {SPEEDS.map((speed) => (
            <Chip
              active={animationSpeed === speed}
              compact
              key={speed}
              label={`${speed}×`}
              onPress={() => setAnimationSpeed(speed)}
              testID={`clothing-lab-speed-${String(speed).replace('.', '-')}`}
            />
          ))}
        </View>
      </LabSection>

      <LabSection title='Deterministik poz'>
        <View style={styles.poseRow}>
          <SquareButton label='‹' onPress={() => selectCriticalPose(-1)} testID='clothing-lab-critical-prev' />
          <View style={styles.poseCopy}>
            <Text style={styles.poseTitle} testID='clothing-lab-critical-pose-label'>
              {currentCriticalPose?.label ?? 'Serbest kare'}
            </Text>
            <Text style={styles.poseProgress} testID='clothing-lab-progress-value'>
              {progress.toFixed(3)} · {Math.round(progress * clip.durationMs)} ms
            </Text>
          </View>
          <SquareButton label='›' onPress={() => selectCriticalPose(1)} testID='clothing-lab-critical-next' />
        </View>
        <ProgressScrubber
          onChange={(nextProgress) => {
            setProgress(nextProgress);
            setPaused(true);
          }}
          progress={progress}
        />
        <View style={styles.frameRow}>
          <Chip
            compact
            label='−1/60'
            onPress={() => {
              setProgress((current) => clamp(current - 1 / 60, 0, 1));
              setPaused(true);
            }}
            testID='clothing-lab-frame-prev'
          />
          <Chip
            compact
            label='+1/60'
            onPress={() => {
              setProgress((current) => clamp(current + 1 / 60, 0, 1));
              setPaused(true);
            }}
            testID='clothing-lab-frame-next'
          />
        </View>
      </LabSection>

      <LabSection title='Kamera'>
        <View style={styles.controlGroup}>
          <Text style={styles.inlineLabel}>Yön</Text>
          <View style={styles.chipGrid}>
            {FACINGS.map((value) => (
              <Chip
                active={facing === value}
                compact
                key={value}
                label={value === 'left' ? 'Sol' : value === 'right' ? 'Sağ' : 'Ön'}
                onPress={() => setFacing(value)}
                testID={`clothing-lab-facing-${value}`}
              />
            ))}
          </View>
        </View>
        <View style={styles.poseRow}>
          <SquareButton label='−' onPress={() => setZoom((current) => clamp(current - 0.1, 0.75, 1.4))} testID='clothing-lab-zoom-out' />
          <View style={styles.poseCopy}>
            <Text style={styles.poseTitle}>Yakınlaştırma</Text>
            <Text style={styles.poseProgress} testID='clothing-lab-zoom-value'>%{Math.round(zoom * 100)}</Text>
          </View>
          <SquareButton label='+' onPress={() => setZoom((current) => clamp(current + 0.1, 0.75, 1.4))} testID='clothing-lab-zoom-in' />
        </View>
      </LabSection>

      <LabSection title='Debug katmanları'>
        <View style={styles.toggleGrid} testID='clothing-lab-debug-options'>
          {DEBUG_OPTIONS.map(([key, label]) => (
            <DebugToggle
              enabled={debugOptions[key]}
              key={key}
              label={label}
              onPress={() => toggleDebug(key)}
              testID={`clothing-lab-debug-${key}`}
            />
          ))}
        </View>
      </LabSection>

      <Card testID='clothing-lab-validation-panel' variant='outlined' style={styles.panel}>
        <View style={styles.panelHeader}>
          <View style={styles.panelHeaderCopy}>
            <Text style={styles.panelTitle}>Kıyafet doğrulaması</Text>
            <Text style={styles.panelSubtitle}>
              {manifest
                ? `${manifest.rendererType} · ${manifest.requiredSkeletonVersion} · ${bodyProfile?.skinId ?? 'profil eksik'}`
                : 'Seçilen ürün için rig manifesti bulunamadı.'}
            </Text>
          </View>
          <StatusBadge
            label={validation?.isProductionReady ? 'Yayına hazır' : validation?.isValid ? 'İnceleme gerekli' : 'Hatalı'}
            tone={validation?.isProductionReady ? 'success' : validation?.isValid ? 'warning' : 'error'}
          />
        </View>
        {validationChecks.length ? (
          <View style={styles.checkGrid}>
            {validationChecks.map(([label, passed]) => (
              <View key={label} style={styles.checkRow}>
                <Text style={[styles.checkMark, passed ? styles.checkMarkPassed : styles.checkMarkFailed]}>{passed ? '✓' : '×'}</Text>
                <Text style={styles.checkLabel}>{label}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.emptyPanelText}>Doğrulama sonucu yok.</Text>
        )}
        {validation?.errors.map((error: string) => (
          <Text key={`error-${error}`} style={styles.errorText}>• {error}</Text>
        ))}
        {validation?.warnings.map((warning: string) => (
          <Text key={`warning-${warning}`} style={styles.warningText}>• {warning}</Text>
        ))}
      </Card>

      <Card testID='clothing-lab-draw-order-panel' variant='outlined' style={styles.panel}>
        <Text style={styles.panelTitle}>Aktif draw order</Text>
        <Text style={styles.panelSubtitle}>
          {animation} · {progress.toFixed(3)} · {sortedAttachments.length} attachment
        </Text>
        <View style={styles.drawOrderList}>
          {renderPlan.drawOrder.map((slotName, index) => {
            const attachments = attachmentsBySlot.get(slotName) ?? [];
            const isActive = attachments.length > 0;
            return (
              <View
                key={slotName}
                style={[styles.drawOrderRow, isActive && styles.drawOrderRowActive]}
                testID={`clothing-lab-draw-order-${slotName}`}>
                <Text style={styles.drawOrderIndex}>{String(index + 1).padStart(2, '0')}</Text>
                <View style={styles.drawOrderCopy}>
                  <Text style={[styles.drawOrderSlot, isActive && styles.drawOrderSlotActive]}>{slotName}</Text>
                  <Text style={styles.drawOrderAttachment}>
                    {isActive ? attachments.join(', ') : 'boş'}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
        {renderPlan.errors.map((error) => (
          <Text key={`render-error-${error}`} style={styles.errorText}>• {error}</Text>
        ))}
      </Card>
    </Screen>
  );
}

function LabSection({ children, title }: { children: ReactNode; title: string }) {
  return (
    <Card variant='outlined' style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </Card>
  );
}

function Chip({
  active = false,
  compact = false,
  label,
  onPress,
  testID,
}: {
  active?: boolean;
  compact?: boolean;
  label: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.chip, compact && styles.chipCompact, active && styles.chipActive]}
      testID={testID}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function SquareButton({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable accessibilityRole='button' onPress={onPress} style={styles.squareButton} testID={testID}>
      <Text style={styles.squareButtonText}>{label}</Text>
    </Pressable>
  );
}

function DebugToggle({ enabled, label, onPress, testID }: { enabled: boolean; label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable
      accessibilityRole='switch'
      accessibilityState={{ checked: enabled }}
      onPress={onPress}
      style={[styles.toggle, enabled && styles.toggleActive]}
      testID={testID}>
      <View style={[styles.toggleTrack, enabled && styles.toggleTrackActive]}>
        <View style={[styles.toggleThumb, enabled && styles.toggleThumbActive]} />
      </View>
      <Text style={[styles.toggleLabel, enabled && styles.toggleLabelActive]}>{label}</Text>
    </Pressable>
  );
}

function ProgressScrubber({ progress, onChange }: { progress: number; onChange: (progress: number) => void }) {
  const [width, setWidth] = useState(1);
  const updateFromEvent = (event: GestureResponderEvent) => {
    onChange(clamp(event.nativeEvent.locationX / width, 0, 1));
  };
  const handleLayout = (event: LayoutChangeEvent) => {
    setWidth(Math.max(1, event.nativeEvent.layout.width));
  };
  const percentage = `${progress * 100}%` as `${number}%`;

  return (
    <Pressable
      accessibilityActions={[{ name: 'decrement' }, { name: 'increment' }]}
      accessibilityLabel='Animasyon ilerlemesi'
      accessibilityRole='adjustable'
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'increment') onChange(clamp(progress + 0.01, 0, 1));
        if (event.nativeEvent.actionName === 'decrement') onChange(clamp(progress - 0.01, 0, 1));
      }}
      onLayout={handleLayout}
      onPress={updateFromEvent}
      style={styles.scrubber}
      testID='clothing-lab-progress-scrubber'>
      <View style={[styles.scrubberFill, { width: percentage }]} />
      <View style={[styles.scrubberThumb, { left: percentage }]} />
    </Pressable>
  );
}

function StatusBadge({ label, tone }: { label: string; tone: 'success' | 'warning' | 'error' }) {
  return (
    <View style={[
      styles.statusBadge,
      tone === 'success' ? styles.statusSuccess : tone === 'warning' ? styles.statusWarning : styles.statusError,
    ]}>
      <Text style={styles.statusBadgeText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  devBadge: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.pill, backgroundColor: colors.ink },
  devBadgeText: { ...typography.overline, color: colors.white },
  previewCard: { alignItems: 'center', gap: spacing.md, overflow: 'hidden' },
  previewMeta: { width: '100%', alignItems: 'center', gap: spacing.xs },
  previewTitle: { ...typography.h3, color: colors.ink, textAlign: 'center' },
  previewDetail: { ...typography.caption, color: colors.inkMuted, textAlign: 'center' },
  rendererFrame: { width: '100%', minHeight: 286, alignItems: 'center', justifyContent: 'center', borderRadius: radii.lg, backgroundColor: 'rgba(255,255,255,0.46)', overflow: 'hidden' },
  section: { gap: spacing.md, marginTop: spacing.md },
  sectionTitle: { ...typography.h3, color: colors.ink },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 44, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.paper },
  chipCompact: { minWidth: 48, minHeight: 40, paddingHorizontal: spacing.sm },
  chipActive: { borderColor: colors.broccoli, backgroundColor: colors.broccoli },
  chipText: { ...typography.label, color: colors.inkMuted },
  chipTextActive: { color: colors.white },
  itemScroller: { gap: spacing.sm, paddingVertical: spacing.xs, paddingRight: spacing.md },
  itemChip: { width: 156, minHeight: 76, padding: spacing.md, justifyContent: 'center', gap: spacing.xs, borderRadius: radii.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper },
  itemChipActive: { borderColor: colors.broccoli, backgroundColor: colors.broccoli },
  itemChipText: { ...typography.caption, color: colors.ink },
  itemChipTextActive: { color: colors.white },
  itemChipStatus: { ...typography.overline, color: colors.inkMuted },
  stageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  playbackRow: { flexDirection: 'row', gap: spacing.sm },
  playButton: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md, borderWidth: 1, borderColor: colors.broccoli, backgroundColor: colors.broccoliLight },
  playButtonActive: { backgroundColor: colors.broccoli },
  playButtonText: { ...typography.label, color: colors.broccoliDark },
  playButtonTextActive: { color: colors.white },
  secondaryButton: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.paper },
  secondaryButtonText: { ...typography.label, color: colors.ink },
  speedRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  inlineLabel: { ...typography.label, color: colors.inkMuted, marginRight: spacing.xs },
  poseRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  poseCopy: { flex: 1, alignItems: 'center' },
  poseTitle: { ...typography.bodyStrong, color: colors.ink, textAlign: 'center' },
  poseProgress: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs, textAlign: 'center' },
  squareButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.paper },
  squareButtonText: { fontSize: 28, lineHeight: 31, color: colors.broccoliDark },
  scrubber: { height: 32, justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.creamDeep, overflow: 'visible' },
  scrubberFill: { position: 'absolute', left: 0, height: 8, borderRadius: radii.pill, backgroundColor: colors.broccoli },
  scrubberThumb: { position: 'absolute', width: 20, height: 20, marginLeft: -10, borderRadius: 10, borderWidth: 3, borderColor: colors.paper, backgroundColor: colors.broccoliDark },
  frameRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  controlGroup: { gap: spacing.sm },
  toggleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  toggle: { width: '48%', minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderWidth: 1, borderColor: colors.line, borderRadius: radii.md, backgroundColor: colors.paper },
  toggleActive: { borderColor: colors.broccoli, backgroundColor: colors.broccoliMist },
  toggleTrack: { width: 38, height: 22, padding: 3, borderRadius: radii.pill, backgroundColor: colors.lineStrong },
  toggleTrackActive: { backgroundColor: colors.broccoli },
  toggleThumb: { width: 16, height: 16, borderRadius: 8, backgroundColor: colors.white },
  toggleThumbActive: { transform: [{ translateX: 16 }] },
  toggleLabel: { ...typography.caption, flex: 1, color: colors.inkMuted },
  toggleLabelActive: { color: colors.broccoliDark },
  panel: { gap: spacing.md, marginTop: spacing.md },
  panelHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  panelHeaderCopy: { flex: 1 },
  panelTitle: { ...typography.h3, color: colors.ink },
  panelSubtitle: { ...typography.caption, color: colors.inkMuted, marginTop: spacing.xs },
  statusBadge: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radii.pill },
  statusSuccess: { backgroundColor: colors.broccoliLight },
  statusWarning: { backgroundColor: colors.sunLight },
  statusError: { backgroundColor: colors.peachLight },
  statusBadgeText: { ...typography.overline, color: colors.ink },
  checkGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  checkRow: { width: '48%', flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  checkMark: { width: 20, fontSize: 18, lineHeight: 20, fontWeight: '800', textAlign: 'center' },
  checkMarkPassed: { color: colors.broccoli },
  checkMarkFailed: { color: colors.rose },
  checkLabel: { ...typography.caption, flex: 1, color: colors.ink },
  emptyPanelText: { ...typography.body, color: colors.inkMuted },
  errorText: { ...typography.caption, color: '#A63E3E' },
  warningText: { ...typography.caption, color: '#8B6424' },
  drawOrderList: { gap: spacing.xs },
  drawOrderRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radii.sm, backgroundColor: colors.cream },
  drawOrderRowActive: { backgroundColor: colors.broccoliMist, borderWidth: 1, borderColor: colors.broccoliLight },
  drawOrderIndex: { ...typography.overline, width: 24, color: colors.inkFaint },
  drawOrderCopy: { flex: 1 },
  drawOrderSlot: { ...typography.caption, color: colors.inkMuted },
  drawOrderSlotActive: { color: colors.broccoliDark },
  drawOrderAttachment: { ...typography.caption, color: colors.inkFaint },
});
