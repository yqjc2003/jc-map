/**
 * 设备定位（浏览器 Geolocation API）
 *
 * 定位按钮和限飞区面板的「按当前位置查询」共用这里，
 * 方便把浏览器的原始错误码翻译成用户看得懂的中文提示。
 */

/** 定位结果 */
export interface CurrentPosition {
  lng: number;
  lat: number;
  /** 水平精度（米） */
  accuracy: number;
}

/** 定位错误 */
export class GeolocationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeolocationError";
  }
}

/** 浏览器定位错误码（1=权限被拒 2=位置不可用 3=超时） */
interface GeolocationErrorLike {
  code: number;
  message?: string;
}

/**
 * 把 GeolocationPositionError 翻译成中文提示
 */
function describeError(err: GeolocationErrorLike): string {
  const code = err.code;
  if (code === 1) return "定位权限被拒绝，请在浏览器设置中允许定位";
  if (code === 2) return "暂时无法获取位置信息，请稍后重试";
  if (code === 3) return "定位超时，请稍后重试";
  return "定位失败，请稍后重试";
}

/**
 * 获取设备当前位置
 *
 * @param timeout 超时（毫秒），默认 10 秒
 */
export function getCurrentPosition(timeout = 10_000): Promise<CurrentPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new GeolocationError("当前浏览器不支持定位功能"));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lng: pos.coords.longitude,
          lat: pos.coords.latitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => {
        reject(new GeolocationError(describeError(err)));
      },
      {
        enableHighAccuracy: true,
        timeout,
        maximumAge: 30_000,
      }
    );
  });
}
