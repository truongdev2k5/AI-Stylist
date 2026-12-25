export function cameraMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  switch (name) {
    case "NotAllowedError": case "PermissionDeniedError":
      return "Trình duyệt chưa được phép dùng camera. Hãy cấp quyền camera cho trang rồi thử lại.";
    case "NotFoundError": case "DevicesNotFoundError":
      return "Không tìm thấy camera. Hãy kiểm tra kết nối camera rồi thử lại.";
    case "NotReadableError": case "TrackStartError": case "AbortError":
      return "Không khởi động được camera. Hãy đóng ứng dụng khác đang dùng camera, kiểm tra công tắc camera rồi thử lại.";
    case "OverconstrainedError":
      return "Camera không hỗ trợ cấu hình yêu cầu. Hãy kiểm tra camera rồi thử lại.";
    default: return error instanceof Error ? error.message : "Không mở được camera. Hãy thử lại.";
  }
}

export async function requestCamera(devices: MediaDevices): Promise<MediaStream> {
  try {
    return await devices.getUserMedia({ video: { facingMode: { ideal: "user" } }, audio: false });
  } catch (error) {
    if (!(error instanceof Error) || !["OverconstrainedError", "NotReadableError", "AbortError"].includes(error.name)) throw error;
    return devices.getUserMedia({ video: true, audio: false });
  }
}
