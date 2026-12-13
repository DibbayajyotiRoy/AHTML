'use client';

import { useState } from 'react';
import { trackEvent } from '@/lib/analytics';

type CopyButtonProps = {
  text: string;
  label?: string;
  audience?: 'publisher' | 'agent';
  packageName?: string;
  framework?: string;
  location: string;
};

export default function CopyButton({
  text,
  label = 'Copy',
  audience,
  packageName,
  framework,
  location,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      trackEvent('install_command_copied', {
        audience,
        package: packageName,
        framework,
        location,
      });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button className="copy-button" type="button" onClick={copy} aria-live="polite">
      {copied ? 'Copied' : label}
    </button>
  );
}
