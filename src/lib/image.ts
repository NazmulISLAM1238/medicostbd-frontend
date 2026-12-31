/**
 * Crops an uploaded image to a centered square and compresses to a safe JPEG data URL.
 */
export function toAvatar(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("শুধুমাত্র বৈধ ছবির ফাইল অনুমোদিত।"));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const m = Math.min(img.width, img.height);
      const ctx = c.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("ছবি প্রসেস করা যায়নি।"));
        return;
      }
      ctx.drawImage(
        img,
        (img.width - m) / 2,
        (img.height - m) / 2,
        m,
        m,
        0,
        0,
        size,
        size
      );
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("ছবি পড়া যায়নি।"));
    };
    img.src = url;
  });
}
