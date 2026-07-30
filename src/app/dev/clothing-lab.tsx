import { Redirect } from 'expo-router';

import { ClothingLabScreen } from '@/features/dev/ClothingLabScreen';

export default function ClothingLabRoute() {
  if (!__DEV__) return <Redirect href='/' />;

  return <ClothingLabScreen />;
}
