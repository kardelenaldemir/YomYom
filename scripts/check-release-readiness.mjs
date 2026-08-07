import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function readLocalEnv() {
  try {
    const source = readFileSync(resolve('.env'), 'utf8');
    return Object.fromEntries(
      source
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#') && line.includes('='))
        .map((line) => {
          const separator = line.indexOf('=');
          return [
            line.slice(0, separator).trim(),
            line.slice(separator + 1).trim().replace(/^['"]|['"]$/g, ''),
          ];
        }),
    );
  } catch {
    return {};
  }
}

const localEnv = readLocalEnv();
const valueFor = (key) => process.env[key]?.trim() || localEnv[key]?.trim() || '';
const failures = [];

for (const key of [
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
]) {
  if (!valueFor(key)) failures.push(`${key} tanımlı değil.`);
}

for (const key of [
  'EXPO_PUBLIC_PRIVACY_POLICY_URL',
  'EXPO_PUBLIC_ACCOUNT_DELETION_URL',
]) {
  const value = valueFor(key);
  if (!/^https:\/\//i.test(value)) {
    failures.push(`${key} herkese açık bir HTTPS adresi olmalıdır.`);
  }
}

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valueFor('EXPO_PUBLIC_SUPPORT_EMAIL'))) {
  failures.push('EXPO_PUBLIC_SUPPORT_EMAIL geçerli ve takip edilen bir adres olmalıdır.');
}

const appConfig = JSON.parse(readFileSync(resolve('app.json'), 'utf8'));
if (appConfig.expo?.android?.package !== 'com.yomyom.app') {
  failures.push('Android package kimliği beklenen com.yomyom.app değil.');
}
if ((appConfig.expo?.android?.versionCode ?? 0) < 1) {
  failures.push('Android versionCode pozitif olmalıdır.');
}

if (failures.length > 0) {
  console.error('Yayın kontrolü başarısız:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log('Yayın ortamı için zorunlu proje değişkenleri hazır.');
}
