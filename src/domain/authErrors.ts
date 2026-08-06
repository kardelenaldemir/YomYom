/**
 * Kayıt sırasında Supabase (ya da başka bir sağlayıcı) oturum döndürmeden
 * başarıyla tamamlanabilir — e-posta onayı bekleniyordur ya da adres zaten
 * kayıtlıdır. Bunlar auth hatası değildir; arayüz bu iki durumu birbirinden
 * ve gerçek hatalardan ayırt edebilsin diye ayrı sınıflar olarak modellenir.
 */
export class EmailConfirmationRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EmailConfirmationRequiredError';
  }
}

export class EmailAlreadyRegisteredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EmailAlreadyRegisteredError';
  }
}
