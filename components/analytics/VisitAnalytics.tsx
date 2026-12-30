"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

import { ANALYTICS_CONSENT_KEY } from "@/lib/analytics/consent";
import { getTrackableVisitUrl } from "@/lib/analytics/visit-url";

function hasRefusedAnalytics() {
  try {
    return window.localStorage.getItem(ANALYTICS_CONSENT_KEY) === "rejected";
  } catch {
    return false;
  }
}

function beforeSend(event: BeforeSendEvent): BeforeSendEvent | null {
  if (hasRefusedAnalytics()) return null;

  const url = getTrackableVisitUrl(event.url);
  return url ? { ...event, url } : null;
}

/** Estatísticas de visitas do Vercel, sem cookies. */
export function VisitAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
