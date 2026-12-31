# FirstLook plan

FirstLook finds local businesses that need a website, makes each one a preview, and helps a freelancer win the job.

## What is in this version

1. **Find leads.** Pick a trade and an area. See who has no website, a broken one, or a working one. Save the good ones.
2. **Onboarding.** Six short steps that end with a real search and a first preview.
3. **Preview and visibility check.** Five templates, a before and after switch, and a review comparison the user fills in.
4. **Outreach.** WhatsApp, Instagram, Facebook and email messages, written for the reason the business is a lead. Always sent by hand.
5. **Follow-ups.** Day 3 and day 7 reminders, and a notice when a business opens its preview.
6. **Pipeline.** List and board views, deal value, and an activity log for each lead.
7. **Payment requests.** A branded PDF with a deposit, a balance and the user's own bank details or payment link.
8. **Playbook.** Reply drafts for common objections.

## What comes later

Static HTML export, agency domains for previews, and paid search credits.

## Decisions

| Decision | Why |
| --- | --- |
| Leads come from the **Overture Maps** open dataset, not Google Places | Google's terms do not allow saving business names and addresses. Overture's licences do, and there is no cost per search. Ikorodu alone has about 1,200 businesses with a phone and no website. |
| Review numbers are typed in by the user, with the date | They come from Google, so FirstLook does not collect or store them by itself. |
| No automatic sending on any channel | It gets accounts banned. |
| Payments go straight to the user | FirstLook never holds client money and is not accounting software. |
| View tracking stores no IP address and no visitor identity | A count and a time are enough to know when to follow up. |
