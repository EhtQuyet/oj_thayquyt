import type { JourneyWallet } from "@thayquyt/contracts";
import { useEffect, useSyncExternalStore } from "react";
import { journey } from "./library.ts";

let wallet: JourneyWallet | null = null;
const listeners = new Set<() => void>();
const put = (next: JourneyWallet | null) => {
  wallet = next;
  for (const notify of listeners) notify();
};
/** Đọc lại XP, sao, xu; gọi sau khi qua một ải. Hỏng mạng thì giữ số cũ, game vẫn chơi được. */
export const loadWallet = () => journey.wallet().then(put, () => undefined);

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};
export const useWallet = () => useSyncExternalStore(subscribe, () => wallet);
/** Vào game thì đọc số mới, ra thì quên, để người đăng nhập sau không thấy số của người trước. */
export function useWalletOwner(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return;
    void loadWallet();
    return () => put(null);
  }, [userId]);
}
