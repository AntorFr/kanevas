import { useEffect, useState } from 'react';

/** True while a dialog is open anywhere in the page (a node `role="dialog"` or `"alertdialog"`). */
export function useDialogueOuvert(): boolean {
  const lire = () => typeof document !== 'undefined' && document.querySelector('[role="dialog"], [role="alertdialog"]') !== null;
  const [ouvert, setOuvert] = useState(lire);
  useEffect(() => {
    const o = new MutationObserver(() => setOuvert(lire()));
    o.observe(document.body, { childList: true, subtree: true });
    setOuvert(lire());
    return () => o.disconnect();
  }, []);
  return ouvert;
}
