import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function initNativeAndroid(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setBackgroundColor({ color: '#1b1145' });
    await StatusBar.setStyle({ style: Style.Dark });
  } catch {
    // Non-blocking on older WebViews/plugins
  }
  try {
    await SplashScreen.hide();
  } catch {
    // Non-blocking
  }
}

export async function syncAndroidStatusBarTheme(bgHex: string, isLightSurface: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const safeColor = /^#[0-9a-fA-F]{6}$/.test(bgHex) ? bgHex : '#1a1045';
    await StatusBar.setBackgroundColor({ color: safeColor });
    // Style.Light gives dark icons for light backgrounds; Style.Dark gives light icons for dark backgrounds
    await StatusBar.setStyle({ style: isLightSurface ? Style.Light : Style.Dark });
  } catch {
    // Non-blocking on older WebViews/plugins
  }
}

export function subscribeAndroidBackButton(onBack: () => boolean): () => void {
  if (!isNativeAndroid()) {
    return () => {};
  }
  let removed = false;
  let listenerHandle: { remove: () => Promise<void> } | null = null;

  void CapApp.addListener('backButton', () => {
    const handled = onBack();
    if (!handled) {
      void CapApp.exitApp();
    }
  })
    .then((handle) => {
      if (removed) {
        void handle.remove();
      } else {
        listenerHandle = handle;
      }
    })
    .catch(() => {});

  return () => {
    removed = true;
    if (listenerHandle) {
      void listenerHandle.remove();
      listenerHandle = null;
    }
  };
}
