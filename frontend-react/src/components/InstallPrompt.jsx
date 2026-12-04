import React, { useEffect, useState } from 'react';
import Icon from './Icon';

const DISMISS_KEY = 'utc_install_dismissed';

function isStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

export default function InstallPrompt() {
  const [promptEvent, setPromptEvent] = useState(null);
  const [iosHint, setIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(
    () => isStandalone() || localStorage.getItem(DISMISS_KEY) === '1'
  );

  useEffect(() => {
    if (isStandalone()) {
      setDismissed(true);
      return undefined;
    }

    const onPrompt = (event) => {
      event.preventDefault();
      setPromptEvent(event);
    };
    const onInstalled = () => {
      setPromptEvent(null);
      setDismissed(true);
      localStorage.setItem(DISMISS_KEY, '1');
    };

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    if (/iphone|ipad|ipod/i.test(window.navigator.userAgent)) setIosHint(true);

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = () => {
    setDismissed(true);
    localStorage.setItem(DISMISS_KEY, '1');
  };

  if (dismissed || (!promptEvent && !iosHint)) return null;

  const install = async () => {
    promptEvent.prompt();
    await promptEvent.userChoice;
    setPromptEvent(null);
    dismiss();
  };

  return (
    <div className="install-bar" role="region" aria-label="Install ArborCarbon">
      <Icon name="download" size={14} />
      <span>
        <b>Install ArborCarbon.</b>{' '}
        {promptEvent
          ? 'Add it to your desktop or home screen; it then opens in its own window and works without a network.'
          : 'Tap Share, then “Add to Home Screen” to install it on this iPhone or iPad.'}
      </span>
      <div className="install-actions">
        {promptEvent && (
          <button type="button" className="btn sm" onClick={install}>
            Install
          </button>
        )}
        <button type="button" className="btn ghost sm" onClick={dismiss}>
          Not now
        </button>
      </div>
    </div>
  );
}
