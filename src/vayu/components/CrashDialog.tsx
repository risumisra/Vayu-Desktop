import { useState, type FC } from 'react';
import type { CrashReport } from '../types';
import { tauriBridge } from '../core/tauriBridge';

interface CrashDialogProps {
  report: CrashReport;
  onDone: (toastMessage?: string) => void;
}

export const CrashDialog: FC<CrashDialogProps> = ({ report, onDone }) => {
  const [showLog, setShowLog] = useState(false);
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    setSending(true);
    try {
      await tauriBridge.sendCrashReport();
      onDone('Crash report sent');
    } catch {
      onDone('Crash report dismissed');
    } finally {
      setSending(false);
    }
  };

  const handleDismiss = async () => {
    await tauriBridge.dismissCrashReport();
    onDone();
  };

  return (
    <div className="vayu-backdrop" role="dialog" aria-modal="true" aria-label="Vayu Closed Unexpectedly">
      <div className="vayu-modal compact" style={{ width: 'min(520px, 94vw)' }}>
        <div className="vayu-modal-header">
          <h2 className="vayu-modal-title">Vayu Closed Unexpectedly</h2>
        </div>

        <div className="vayu-modal-body">
          <div className="vayu-row-subtitle" style={{ fontSize: 13, lineHeight: 1.55 }}>
            A crash was detected from your last session. Would you like to send the technical error log to the developer? No chats or personal account data are included.
          </div>

          {showLog && (
            <pre className="vayu-code-block">
              {[
                `Platform: ${report.platform}`,
                `Version: ${report.app_version}`,
                `Thread: ${report.thread_name}`,
                `Error: ${report.exception_class}: ${report.exception_message}`,
                '',
                report.stack_trace,
              ].join('\n')}
            </pre>
          )}
        </div>

        <div className="vayu-modal-footer">
          <button
            type="button"
            className="vayu-btn"
            onClick={() => setShowLog((prev) => !prev)}
          >
            View Log
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="vayu-btn" onClick={() => void handleDismiss()}>
              Dismiss
            </button>
            <button
              type="button"
              className="vayu-btn primary"
              disabled={sending}
              onClick={() => void handleSend()}
            >
              Send Report
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
