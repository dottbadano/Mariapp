export const UNLIMITED_SECRETARY_EMAILS = ['dott.badano@gmail.com'];

export const STANDARD_MAX_SECRETARIES = 1;

export function getMaxSecretariesForDoctor(email) {
  const normalized = (email || '').trim().toLowerCase();
  if (UNLIMITED_SECRETARY_EMAILS.includes(normalized)) {
    return Infinity;
  }
  return STANDARD_MAX_SECRETARIES;
}

export function canAddSecretary(doctorEmail, currentSecretariesCount) {
  const limit = getMaxSecretariesForDoctor(doctorEmail);
  return currentSecretariesCount < limit;
}
