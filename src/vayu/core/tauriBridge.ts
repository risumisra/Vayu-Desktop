import type {
  ChatAnalyticsRow,
  CrashReport,
  DecoyMessageRecord,
  DeletedMessageRecord,
  EditHistoryRecord,
  UpdateCheckResult,
  VayuConfig,
} from '../types';
import { VAYU_DEFAULT_CONFIG } from '../constants';

interface TauriInternals {
  invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

interface TauriEventApi {
  listen: <T>(event: string, handler: (evt: { payload: T }) => void) => Promise<() => void>;
}

interface TauriGlobal {
  core?: TauriInternals;
  event?: TauriEventApi;
  shell?: { open: (url: string) => Promise<void> };
}

function getTauri(): TauriGlobal | undefined {
  return (window as unknown as { __TAURI__?: TauriGlobal }).__TAURI__;
}

function getInvoke(): TauriInternals['invoke'] | undefined {
  const t = getTauri();
  if (t?.core?.invoke) {
    return t.core.invoke;
  }
  const internal = (window as unknown as { __TAURI_INTERNALS__?: TauriInternals }).__TAURI_INTERNALS__;
  return internal?.invoke;
}

async function call<T>(cmd: string, args?: Record<string, unknown>, fallback?: T): Promise<T> {
  const inv = getInvoke();
  if (!inv) {
    if (fallback !== undefined) {
      return fallback;
    }
    throw new Error('Desktop bridge unavailable');
  }
  return inv<T>(cmd, args);
}

export async function listenEvent<T>(event: string, handler: (payload: T) => void): Promise<() => void> {
  const t = getTauri();
  if (t?.event?.listen) {
    return t.event.listen<T>(event, (evt) => handler(evt.payload));
  }
  try {
    const mod = await import('@tauri-apps/api/event');
    return await mod.listen<T>(event, (evt) => handler(evt.payload));
  } catch {
    return () => {};
  }
}

export async function openExternalUrl(url: string): Promise<void> {
  const t = getTauri();
  if (t?.shell?.open) {
    await t.shell.open(url);
    return;
  }
  try {
    const mod = await import('@tauri-apps/plugin-shell');
    await mod.open(url);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export const tauriBridge = {
  getConfig: (): Promise<VayuConfig> => {
    const localRaw = localStorage.getItem('vayu_config_mirror');
    const localFallback = localRaw
      ? { ...VAYU_DEFAULT_CONFIG, ...(JSON.parse(localRaw) as Partial<VayuConfig>) }
      : VAYU_DEFAULT_CONFIG;
    return call<VayuConfig>('get_vayu_config', undefined, localFallback);
  },

  saveConfig: async (config: VayuConfig): Promise<VayuConfig> => {
    try {
      localStorage.setItem('vayu_config_mirror', JSON.stringify(config));
    } catch {}
    return call<VayuConfig>('save_vayu_config', { config }, config);
  },

  setPin: (pin: string, isDecoy: boolean, chatId?: string): Promise<void> =>
    call<void>('set_vayu_pin', { pin, isDecoy, chatId: chatId ?? null }),

  verifyPin: (chatId: string, pin: string): Promise<'real' | 'decoy' | 'invalid'> =>
    call<'real' | 'decoy' | 'invalid'>('verify_vayu_pin', { chatId, pin }, 'invalid'),

  clearPin: (isDecoy: boolean, chatId?: string): Promise<void> =>
    call<void>('clear_vayu_pin', { isDecoy, chatId: chatId ?? null }),

  isWindowsHelloAvailable: (): Promise<boolean> =>
    call<boolean>('is_windows_hello_available', undefined, false),

  verifyWindowsHello: (prompt: string): Promise<boolean> =>
    call<boolean>('verify_windows_hello', { prompt }, false),

  setCaptureShield: (enabled: boolean): Promise<void> =>
    call<void>('set_screen_capture_shield', { enabled }, undefined),

  saveDeletedMessage: (
    chatId: string,
    messageId: number,
    senderName: string,
    text: string,
    mediaType: string,
  ): Promise<void> =>
    call<void>('save_deleted_message', { chatId, messageId, senderName, text, mediaType }, undefined),

  listDeletedMessages: (chatId?: string, limit = 100): Promise<DeletedMessageRecord[]> =>
    call<DeletedMessageRecord[]>('list_deleted_messages', { chatId: chatId ?? null, limit }, []),

  saveEditHistory: (
    chatId: string,
    messageId: number,
    previousText: string,
    newText: string,
  ): Promise<void> =>
    call<void>('save_edit_history', { chatId, messageId, previousText, newText }, undefined),

  listEditHistory: (chatId: string, messageId?: number): Promise<EditHistoryRecord[]> =>
    call<EditHistoryRecord[]>('list_edit_history', { chatId, messageId: messageId ?? null }, []),

  saveDecoySentMessage: (chatId: string, text: string): Promise<number> =>
    call<number>('save_decoy_sent_message', { chatId, text }, Date.now()),

  listDecoySentMessages: (chatId: string): Promise<DecoyMessageRecord[]> =>
    call<DecoyMessageRecord[]>('list_decoy_sent_messages', { chatId }, []),

  recordChatActivity: (chatId: string): Promise<void> =>
    call<void>('record_chat_activity', { chatId }, undefined),

  getOfflineAnalytics: (): Promise<ChatAnalyticsRow[]> =>
    call<ChatAnalyticsRow[]>('get_offline_analytics', undefined, []),

  clearHistory: (): Promise<void> =>
    call<void>('clear_vayu_history', undefined, undefined),

  saveViewOnceFile: (base64Data: string, filename: string, isVideo: boolean): Promise<string> =>
    call<string>('save_view_once_file', { base64Data, filename, isVideo }),

  sendNativeNotification: (chatId: string, title: string, body: string): Promise<void> =>
    call<void>('send_native_notification', { chatId, title, body }, undefined),

  getPendingCrashReport: (): Promise<CrashReport | null> =>
    call<CrashReport | null>('get_pending_crash_report', undefined, null),

  dismissCrashReport: (): Promise<void> =>
    call<void>('dismiss_crash_report', undefined, undefined),

  sendCrashReport: (): Promise<boolean> =>
    call<boolean>('send_crash_report', undefined, false),

  reportRendererError: (
    exceptionClass: string,
    exceptionMessage: string,
    stackTrace: string,
  ): Promise<void> =>
    call<void>('report_renderer_error', { exceptionClass, exceptionMessage, stackTrace }, undefined),

  checkUpdates: (): Promise<UpdateCheckResult> =>
    call<UpdateCheckResult>('check_vayu_updates'),

  installUpdate: (update: UpdateCheckResult): Promise<string> =>
    call<string>('install_vayu_update', {
      installerUrl: update.installerUrl,
      installerName: update.installerName,
      sha256Url: update.sha256Url,
      expectedSha256: update.expectedSha256,
    }),

  minimizeWindow: (): Promise<void> =>
    call<void>('window_minimize', undefined, undefined),

  toggleMaximizeWindow: (): Promise<boolean> =>
    call<boolean>('window_toggle_maximize', undefined, false),

  hideToTray: (): Promise<void> =>
    call<void>('window_hide_to_tray', undefined, undefined),

  updateTrayLockState: (locked: boolean): Promise<void> =>
    call<void>('update_tray_lock_state', { locked }, undefined),

  quitApp: (): Promise<void> =>
    call<void>('app_quit', undefined, undefined),
};
