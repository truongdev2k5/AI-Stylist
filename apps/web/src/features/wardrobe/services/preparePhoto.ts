const maxUpload = 1024 * 1024;
const formats = ["image/jpeg", "image/png", "image/webp"];

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Không đọc được ảnh."));
    reader.readAsDataURL(blob);
  });
}

export async function preparePhoto(file: File): Promise<string> {
  if (!formats.includes(file.type) || file.size > 20 * 1024 * 1024)
    throw new Error("Chọn ảnh JPG, PNG hoặc WebP tối đa 20 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    if (file.size <= maxUpload && bitmap.width * bitmap.height <= 16000000)
      return await dataUrl(file);
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Không thể xử lý ảnh.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.88, 0.76, 0.62, 0.48]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", quality),
      );
      if (blob && blob.type === "image/webp" && blob.size <= maxUpload)
        return await dataUrl(blob);
    }
    throw new Error("Không thể nén ảnh xuống 1 MB. Hãy chọn ảnh khác.");
  } finally {
    bitmap.close();
  }
}
