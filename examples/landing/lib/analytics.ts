'use client';

import posthog from 'posthog-js';

export type AnalyticsEvent =
  | 'audience_path_selected'
  | 'install_command_copied'
  | 'framework_selected'
  | 'snapshot_format_selected'
  | 'readiness_scan_started'
  | 'readiness_scan_completed'
  | 'quickstart_step_viewed'
  | 'github_clicked';

export type AnalyticsProperties = Record<string, string | number | boolean | undefined>;

export function trackEvent(event: AnalyticsEvent, properties: AnalyticsProperties = {}) {
  if (typeof window === 'undefined' || process.env.NODE_ENV !== 'production') return;
  if (navigator.doNotTrack === '1') return;
  posthog.capture(event, properties);
}
