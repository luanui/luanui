/** @jsxImportSource react */
import { useState } from 'react';

/** A block of code with a button that copies it. */
export function Code({ children, label }: { children: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(children);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="code">
      <button type="button" onClick={copy}>
        {copied ? 'Copied' : 'Copy'}
        {label && <span className="hidden"> {label}</span>}
      </button>
      <pre tabIndex={0}>{children}</pre>
    </div>
  );
}
