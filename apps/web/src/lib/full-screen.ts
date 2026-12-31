import { useSyncExternalStore } from "react";

const subscribe = (notify: () => void) => {
  document.addEventListener("fullscreenchange", notify);
  return () => document.removeEventListener("fullscreenchange", notify);
};
/** Máy không cho phép (iPhone, khung nhúng) thì cứ chơi trong cửa sổ, không báo lỗi. */
const quietly = (asked: Promise<void> | undefined) => void asked?.catch(() => undefined);

export const canFullScreen = () => document.fullscreenEnabled === true;
/** Chỉ gọi được lúc người dùng vừa bấm. */
export const enterFullScreen = () => {
  if (canFullScreen() && !document.fullscreenElement)
    quietly(document.documentElement.requestFullscreen());
};
export const leaveFullScreen = () => {
  if (document.fullscreenElement) quietly(document.exitFullscreen());
};
export const useFullScreen = () =>
  useSyncExternalStore(subscribe, () => Boolean(document.fullscreenElement));
