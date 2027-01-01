import { useEffect, useState, type FC } from 'react';
import { CloseIcon, FingerprintIcon, LockIcon } from '../icons';
import { tauriBridge } from '../core/tauriBridge';

interface ChatLockModalProps {
  title: string;
  subtitle: string;
  chatId: string;
  realOnly: boolean;
  windowsHelloEnabled: boolean;
  onSuccess: (mode: 'real' | 'decoy') => void;
  onCancel: () => void;
}

export const ChatLockModal: FC<ChatLockModalProps> = ({
  title,
  subtitle,
  chatId,
  realOnly,
  windowsHelloEnabled,
  onSuccess,
  onCancel,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [helloAvailable, setHelloAvailable] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let active = true;
    if (windowsHelloEnabled) {
      void tauriBridge.isWindowsHelloAvailable().then((avail) => {
        if (active) {
          setHelloAvailable(avail);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [windowsHelloEnabled]);

  const submitPin = async (candidate: string) => {
    if (candidate.length < 4 || checking) {
      return;
    }
    setChecking(true);
    setError('');
    try {
      const result = await tauriBridge.verifyPin(chatId, candidate);
      if (result === 'real') {
        onSuccess('real');
        return;
      }
      if (result === 'decoy' && !realOnly) {
        onSuccess('decoy');
        return;
      }
      setError('Incorrect PIN');
      setPin('');
    } catch {
      setError('Unable to verify PIN');
      setPin('');
    } finally {
      setChecking(false);
    }
  };

  const handleDigit = (digit: string) => {
    if (pin.length >= 8) {
      return;
    }
    const next = `${pin}${digit}`;
    setPin(next);
    setError('');
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
    setError('');
  };

  const handleHello = async () => {
    setError('');
    setChecking(true);
    try {
      const ok = await tauriBridge.verifyWindowsHello('Unlock Vayu chat');
      if (ok) {
        onSuccess('real');
      } else {
        setError('Windows Hello verification canceled');
      }
    } catch {
      setError('Windows Hello unavailable');
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    const onKey = (evt: KeyboardEvent) => {
      if (evt.key >= '0' && evt.key <= '9') {
        evt.preventDefault();
        handleDigit(evt.key);
      } else if (evt.key === 'Backspace') {
        evt.preventDefault();
        handleBackspace();
      } else if (evt.key === 'Enter') {
        evt.preventDefault();
        void submitPin(pin);
      } else if (evt.key === 'Escape') {
        evt.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="vayu-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="vayu-modal compact">
        <div className="vayu-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <LockIcon size={17} />
            <h2 className="vayu-modal-title">{title}</h2>
          </div>
          <button type="button" className="vayu-btn-icon" aria-label="Close" onClick={onCancel}>
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="vayu-modal-body" style={{ alignItems: 'center', textAlign: 'center' }}>
          <div className="vayu-row-subtitle">{subtitle}</div>

          <div className="vayu-pin-dots" aria-label={`PIN digits entered: ${pin.length}`}>
            {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
              <span
                key={i}
                className={`vayu-pin-dot${i < pin.length ? ' filled' : ''}`}
              />
            ))}
          </div>

          {error && <div className="vayu-error">{error}</div>}

          <div className="vayu-keypad">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                className="vayu-key"
                onClick={() => handleDigit(digit)}
              >
                {digit}
              </button>
            ))}
            <button type="button" className="vayu-key" onClick={handleBackspace}>
              Del
            </button>
            <button type="button" className="vayu-key" onClick={() => handleDigit('0')}>
              0
            </button>
            <button
              type="button"
              className="vayu-key"
              disabled={pin.length < 4 || checking}
              onClick={() => void submitPin(pin)}
            >
              OK
            </button>
          </div>

          {windowsHelloEnabled && helloAvailable && (
            <button
              type="button"
              className="vayu-btn"
              disabled={checking}
              onClick={() => void handleHello()}
            >
              <FingerprintIcon size={16} />
              Unlock with Windows Hello
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
