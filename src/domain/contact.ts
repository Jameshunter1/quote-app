export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function isValidPhone(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function contactError(phone: string, email: string): string {
  if (!isValidPhone(phone)) {
    return 'Enter a phone number with 7 to 15 digits, or leave it blank.';
  }
  if (!isValidEmail(email)) {
    return 'Enter a valid email address, or leave it blank.';
  }
  return '';
}
