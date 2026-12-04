// Agreement texts (v0.6.0). Original drafts for Graveyard Broker, written in
// plain language. NOT reviewed by a lawyer: have them reviewed before real
// money moves through the platform.
//
// To change a document, ADD a new entry to its `versions` array (newest last)
// instead of editing an old one. Acceptances point at a version id, so old
// texts must stay available for download.

export const AGREEMENT_IDS = ["terms-of-use", "seller-agreement", "buyer-agreement", "mutual-nda", "privacy-policy"] as const;
export type AgreementId = (typeof AGREEMENT_IDS)[number];

export interface AgreementVersionText {
  effective: string; // YYYY-MM-DD
  body: string; // simple markdown: "## " headings, "- " bullets, paragraphs
}

export interface AgreementDef {
  title: string;
  summary: string;
  /** Accepted by clicking (privacy policy is notice-only). */
  acceptable: boolean;
  versions: AgreementVersionText[];
}

const DRAFT_NOTE = "This is a draft. It has not been reviewed by a lawyer and may change.";

export const AGREEMENTS: Record<AgreementId, AgreementDef> = {
  "terms-of-use": {
    title: "Terms of Use",
    summary: "The basic rules for using Graveyard Broker.",
    acceptable: true,
    versions: [
      {
        effective: "2026-12-04",
        body: `${DRAFT_NOTE}

## What Graveyard Broker is
Graveyard Broker scans public code repositories, produces condition reports, and lets owners list projects and talk to possible buyers. We are not a party to any sale, we don't hold money, and we don't provide escrow.

## Reports are information, not advice
Scan results, verdicts and value ranges come from automated rules. They can be wrong or incomplete. They are not legal, financial or valuation advice. Every report lists what was and wasn't checked.

## Your account
- Keep your sign-in details safe. You are responsible for activity on your account.
- Give accurate information. Don't impersonate anyone.
- One person per account. Don't create accounts to get extra free scans.

## Acceptable use
- Only list code you own or have the right to sell.
- Don't post leaked, stolen or proprietary code, malware, or personal data.
- Don't harass other users, spam, or try to move people to scams.
- Don't try to break, overload or reverse the security of the service.

## Content and takedowns
You keep ownership of what you post. You let us display it to run the service. We can remove listings or messages and suspend accounts that break these terms, and we act on reports.

## Paid scans
Scans are sold as one-off credits. Credits for scans that fail are returned automatically.

## Liability
The service is provided as is. To the extent the law allows, we aren't liable for losses from deals between users or from relying on a report.

## Changes
We may update these terms. If we do, we'll ask you to accept the new version before you continue.`,
      },
    ],
  },
  "seller-agreement": {
    title: "Seller Agreement",
    summary: "What you promise when you list a project.",
    acceptable: true,
    versions: [
      {
        effective: "2026-12-04",
        body: `${DRAFT_NOTE}

## Ownership
You confirm that you own the code you list, or have written permission to sell it. Code written for an employer or a client may belong to them; if it does, you need their permission.

## Honest listings
- Describe the project accurately. Don't hide known problems; the scan's blockers are shown to buyers.
- Don't claim revenue, users or traffic you can't show.
- Open-source code stays available under its license. Make clear to buyers what they actually get.

## Confidential information
If a buyer shares information under the Mutual NDA, keep it confidential.

## The deal
The sale is between you and the buyer. Agree the price, payment method and handover in writing. Graveyard Broker doesn't handle payment and isn't responsible for whether a deal completes.

## After a sale
Transfer what you promised, rotate any secrets that were in the code, and unpublish the listing.

## Removal
We may unpublish listings that break this agreement or our Terms of Use.`,
      },
    ],
  },
  "buyer-agreement": {
    title: "Buyer Agreement",
    summary: "What you agree to when you ask to see a listing's details.",
    acceptable: true,
    versions: [
      {
        effective: "2026-12-04",
        body: `${DRAFT_NOTE}

## Do your own checks
Condition reports are automated and can miss things. Check the code, licenses and anything the seller claims before you pay.

## Use of listing details
Use what the seller shares only to decide whether to buy. Don't copy, publish or reuse non-public material from a listing.

## Fair dealing
- Make offers you intend to honour.
- Don't use the platform to collect code or contact details for other purposes.
- Keep negotiation respectful and on the platform where possible.

## The deal
The purchase is between you and the seller. Agree the price, what's included, payment and handover in writing. Graveyard Broker doesn't handle payment or provide escrow.`,
      },
    ],
  },
  "mutual-nda": {
    title: "Mutual Nondisclosure Agreement",
    summary: "Both sides keep each other's non-public information confidential.",
    acceptable: true,
    versions: [
      {
        effective: "2026-12-04",
        body: `${DRAFT_NOTE}

## Parties
This agreement is between you and the other party in each conversation where it applies (the seller of a listing you request access to, or a buyer you approve).

## Confidential information
Non-public information either side shares about a project or a deal: private details, code that isn't public, figures, documents, and the terms being negotiated. It doesn't cover information that is already public (for example a public GitHub repo) or that you already had.

## What you agree to
- Use confidential information only to evaluate and negotiate the deal.
- Don't share it, except with advisers who are bound to keep it confidential.
- Delete it if the other side asks and no deal happens.

## Duration
These duties last two years from the last time information was shared.

## No obligation
Neither side has to complete a deal. Nothing here transfers ownership of anything.`,
      },
    ],
  },
  "privacy-policy": {
    title: "Privacy Policy",
    summary: "What we collect and why.",
    acceptable: false,
    versions: [
      {
        effective: "2026-12-04",
        body: `${DRAFT_NOTE}

## What we collect
- Account details: name, email, and your sign-in method.
- What you create: scans, listings, messages, offers, notes and access requests.
- Basic security data: hashed IP addresses for rate limits and the free-scan check.

## What we don't collect
No tracking or advertising scripts. Secret values found in repos are never stored; reports keep only the file, line and rule name.

## Who sees what
- Your email is never shown to other users.
- Messages are visible only to the two people in the conversation.
- Published listings are visible as described on the marketplace.

## Service providers
We use hosting (Vercel), a database (Neon), email (Resend), GitHub's API to read public repos, and the AI provider chosen by the admin to write listing drafts. AI providers receive scan facts and a redacted README excerpt, never secret values.

## Your choices
Turn off notification emails on your account page. Delete your account and data from the account page at any time.`,
      },,
      {
        effective: "2026-12-05",
        body: `${DRAFT_NOTE}

## What we collect
- Account details: name, email, and your sign-in method.
- What you create: scans, listings, messages, offers, notes and access requests.
- Basic security data: hashed IP addresses for rate limits and the free-scan check.

- Anonymous page-view counts through Vercel Web Analytics: the page address (without anything after the "?"), referrer, country, browser and device type. It uses no cookies and doesn't identify you.

## What we don't collect
No advertising or cross-site tracking scripts. Secret values found in repos are never stored; reports keep only the file, line and rule name.

## Who sees what
- Your email is never shown to other users.
- Messages are visible only to the two people in the conversation.
- Published listings are visible as described on the marketplace.

## Service providers
We use hosting and page-view analytics (Vercel), a database (Neon), email (Resend), GitHub's API to read public repos, and the AI provider chosen by the admin to write listing drafts. AI providers receive scan facts and a redacted README excerpt, never secret values.

## Your choices
Turn off notification emails on your account page. Delete your account and data from the account page at any time.`,
      },
    ],
  },
};
