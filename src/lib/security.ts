const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;
const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";

function convertBanglaDigits(input: string): string {
  return input.replace(/[০-৯]/g, (digit) =>
    String(BANGLA_DIGITS.indexOf(digit))
  );
}

/**
 * Strips HTML tags, script payloads, dangerous URL schemes, and control characters.
 */
export function sanitizeText(input: unknown, maxLength = 500): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/<[^>]*>/g, "")
    .replace(/javascript:/gi, "")
    .replace(/data:text\/html/gi, "")
    .replace(/on\w+\s*=/gi, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength);
}

/**
 * Validates standard Bangladesh mobile numbers (013..019 followed by 8 digits).
 */
export function isValidBdPhone(phone: string): boolean {
  const cleaned = convertBanglaDigits(phone)
    .replace(/[\s\-+]/g, "")
    .replace(/^88/, "");
  return BD_PHONE_REGEX.test(cleaned);
}

/**
 * Normalizes Bangladesh phone number to 11-digit 01XXXXXXXXX format.
 */
export function normalizeBdPhone(phone: string): string {
  return convertBanglaDigits(phone)
    .replace(/[\s\-+]/g, "")
    .replace(/^88/, "")
    .trim();
}

/**
 * Validates password strength for user accounts.
 */
export function validatePasswordStrength(password: string): {
  valid: boolean;
  message?: string;
} {
  if (!password || password.length < 8) {
    return {
      valid: false,
      message: "পাসওয়ার্ড কমপক্ষে 8 অক্ষরের হতে হবে।",
    };
  }
  if (password.length > 128) {
    return {
      valid: false,
      message: "পাসওয়ার্ড 128 অক্ষরের বেশি হতে পারবে না।",
    };
  }
  if (/^\s+$/.test(password)) {
    return {
      valid: false,
      message: "শুধুমাত্র স্পেস দিয়ে পাসওয়ার্ড দেওয়া যাবে না।",
    };
  }
  return { valid: true };
}

/**
 * Verifies file magic bytes against allowed medical document MIME types (JPEG, PNG, WebP, PDF)
 * to prevent disguised executable or HTML uploads.
 */
export function verifyFileSignature(bytes: Uint8Array, mime: string): boolean {
  if (!bytes || bytes.length < 4) return false;

  // PDF: %PDF (0x25 0x50 0x44 0x46)
  if (mime === "application/pdf") {
    return (
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46
    );
  }

  // JPEG: FF D8 FF
  if (mime === "image/jpeg" || mime === "image/jpg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  // PNG: 89 50 4E 47
  if (mime === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }

  // WebP: RIFF....WEBP (0x52 0x49 0x46 0x46)
  if (mime === "image/webp") {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46
    );
  }

  return false;
}
