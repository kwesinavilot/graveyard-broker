"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

// Vercel Web Analytics (v0.8.0): cookieless page-view counts.
// Query strings are removed before sending, because some URLs carry secrets
// (password-reset tokens, unsubscribe tokens) or personal search text.
export function stripQuery(event: BeforeSendEvent): BeforeSendEvent | null {
  try {
    const url = new URL(event.url);
    url.search = "";
    url.hash = "";
    return { ...event, url: url.toString() };
  } catch {
    return null; // unparseable URL: don't send
  }
}

export function SiteAnalytics() {
  return <Analytics beforeSend={stripQuery} />;
}
