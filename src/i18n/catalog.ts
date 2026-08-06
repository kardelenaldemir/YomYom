import type { MascotStageId } from '@/domain';

export const achievementEnglish: Record<string, [string, string]> = {
  'first-1000-steps': ['First 1,000 Steps', 'Reach 1,000 steps in one day.'],
  'first-daily-goal': ['First Goal', 'Complete your first daily step goal.'],
  'three-day-streak': ['Three Days in a Row', 'Reach a 3-day walking streak.'],
  'seven-day-streak': ['A Week of Rhythm', 'Reach a 7-day walking streak.'],
  'ten-thousand-step-day': ['10,000-Step Day', 'Walk 10,000 steps in one day.'],
  'total-50000-steps': ['50,000 Steps', 'Reach 50,000 total steps.'],
  'total-100000-steps': ['100,000 Steps', 'Reach 100,000 total steps.'],
  'total-500000-steps': ['500,000 Steps', 'Reach 500,000 total steps.'],
  'morning-walk': ['Start the Day Moving', 'Take a morning walk.'],
  'evening-walk': ['Evening Walk', 'Take an evening walk.'],
  'complete-week': ['Every Day of the Week', 'Complete your goal every day in the same week.'],
};

export const mascotEnglish: Record<MascotStageId, string> = {
  'very-plump': 'Resting',
  plump: 'Preparing',
  soft: 'Warming up',
  balanced: 'Balanced',
  active: 'Active',
  fit: 'Fit',
  'very-fit': 'Very fit',
};

export const knownErrorEnglish: Record<string, string> = {
  'Geçerli bir e-posta adresi gir.': 'Enter a valid email address.',
  'Şifre en az 6 karakter olmalıdır.': 'Password must be at least 6 characters.',
  'Bir görünen ad gir.': 'Enter a display name.',
  'Giriş yapılamadı.': 'Could not log in.',
  'Kayıt oluşturulamadı.': 'Could not create the account.',
  'Hesap oluşturulamadı.': 'Could not create the account.',
  'Bağlantı gönderilemedi.': 'The link could not be sent.',
  'Hesap silinemedi.': 'Could not delete the account.',
  'E-posta veya şifre hatalı.': 'The email or password is incorrect.',
  'Devam etmeden önce e-postana gelen bağlantıyla hesabını onayla.': 'Confirm your account using the link in your email before continuing.',
  'Bu e-posta adresiyle zaten bir hesap var.': 'An account already exists with this email address.',
  'Hesap silinemedi. Bağlantını kontrol edip tekrar dene.': 'Could not delete the account. Check your connection and try again.',
  'Geçmiş adımlar okunamadı.': 'Step history could not be read.',
  'Hesabın oluşturuldu. Devam etmeden önce e-postana gelen bağlantıyla hesabını onayla.': 'Your account was created. Confirm it using the link in your email before continuing.',
  'Bu e-posta adresiyle zaten bir hesap var. Giriş yapmayı ya da şifreni sıfırlamayı dene.': 'An account already exists with this email address. Try logging in or resetting your password.',
};
