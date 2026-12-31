# Lead research: design

Step 2 of 4. Step 1 (AI providers) is built. Next come personal previews, then own templates with email checks.

## Why

A pitch fails at once if the business already has a website, and a preview feels generic without real services and photos. Today a person has to search for all of this by hand. FirstLook should do that search, show its evidence, and leave the decision to the person.

This is also the "Researcher" in the idea of a mostly autonomous FirstLook, so it must be able to run without a person starting it later.

## Goals

- Say whether a business has its own website, with the evidence and the date.
- Find its social pages, services, prices, opening hours and photos.
- Show where every fact came from.
- Run in the background, for one lead at a time, in about two minutes.

## Not in this step

- Researching whole areas, or on a schedule. That belongs to the autonomy work.
- Redesigned previews. Kept facts only fill empty fields of today's preview.
- Google ratings and review text. Earlier decision: Google's terms do not allow storing them.
- Anything behind a login.

**It has failed if** it says "None found" for a business whose website a person finds in a minute, or if it shows a fact that is not on the page it names.

## Approaches

| | Trade-off |
| --- | --- |
| **A. Fixed steps, with AI only to read and judge (recommended)** | The same searches every time, a known cost for each lead, and testable. It will not follow an unusual clue. |
| B. A free AI agent that decides each search and click | Can follow clues. Cost and time vary, small free models lose their way, and mistakes are hard to trace. |
| C. Firecrawl's own agent | Least code. One paid supplier does everything, and we cannot check how it reached an answer. |

Tools, as the user asked: **Serper** for Google results and **Firecrawl** for reading pages and Instagram.

## What the person sees

On the Check step of a lead:

```text
Research                                    [Research this business]

Searching Google ......... done, 5 searches
Checking websites ........ done, 3 looked at
Reading Instagram ........ working

--------------------------------------------------------------
Website: None found                        Checked 31 Dec 2026
Searched 5 ways, and tried 4 likely addresses.  [See evidence]

Pages that look like theirs
  Instagram  @royalhall_ik    Same phone number       [Use] [No]
  Facebook   Royal Hall Ik.   Same name and area      [Use] [No]

Facts                                              [Keep all]
  Hall for 300 guests    "seats 300 comfortably"  Instagram  [x]
  Open 8am to 10pm       "Mon-Sun 8am-10pm"       directory  [x]

Photos from their pages
  [photo] [photo] [photo]            [Keep the chosen ones]
```

The website answer is one of four:

| Answer | Meaning |
| --- | --- |
| **Has a website** | Found, theirs, and it works. FirstLook advises against pitching "no website" |
| **Broken website** | Found, theirs, and it does not load. Offers to change the reason for the lead |
| **None found** | Every search finished and nothing was theirs. Never shown if a search failed |
| **Not sure** | Something may be theirs, or a step failed. Shows what to look at |

Nothing changes on the lead until the person chooses. The four confirmation boxes stay theirs to tick.

## How it works

1. **Search.** About five Google searches: the name with the area; the phone number in both formats; the name without the social and directory sites; and the name on Instagram and on Facebook.
2. **Guess addresses.** Try likely names such as `royalhall.com.ng`, `.ng` and `.com`. This is free, and uses the safe checker that already exists.
3. **Decide what is theirs.** A page counts when it shows the same phone number, or the same name and area. Rules decide the clear cases. AI judges the rest, and an unclear one stays "Not sure".
4. **Read.** Their Facebook, Instagram and X pages, and up to two directory or booking pages. A website is read only when one turns up.
5. **Pull out facts.** AI returns each fact with the exact words it came from. **The code then looks for those words in the page, and drops the fact if they are not there.** This does not depend on trusting the AI.
6. **Collect photos.** See below. They are downloaded and cleaned like uploads, and stay private until kept.

### Where photos come from

Most leads have no website, so photos have to come from elsewhere. Facebook matters most: of the 358 businesses in Ikorodu, 354 list a Facebook page and 2 list an Instagram name. In this order, up to 12:

1. **Their Facebook page.** Firecrawl's documentation does not list Facebook, so the trial compares two ways: Google image results that come from their page, and a service that reads public Facebook pages.
2. **Their Instagram and X pages.**
3. **Their listing on directory and booking sites**, when the listing counts as theirs.
4. **The person's own uploads**, such as photos saved from the page or sent by the owner.

A photo is offered only when the page it is on counts as theirs. A general image search result is never offered by itself, because it is often another business. With no photos at all, the preview uses a design that does not need any.

A fact is one of: service, price, opening hours, address, capacity, feature, or a short description. Names of staff and customers are not collected.

**Kept facts** are saved on the lead with their source. They fill empty preview fields and are given to "Rewrite with AI" as facts it may use.

## Keys and cost

Settings, tab "AI", gets a second list called "Research tools", with the same test, encryption and removal as AI keys.

| Tool | Free allowance, as reported | One lead uses, by estimate |
| --- | --- | --- |
| Serper | 2,500 searches, once | about 5 |
| Firecrawl | 1,000 credits a month | about 11. Instagram is 8, or 21 when its backup is used |

- **One is enough.** Without Serper, Firecrawl does the searches. Without Firecrawl, FirstLook reads ordinary pages itself and skips social pages.
- A lead stops at 30 Firecrawl credits. An account can research 30 leads a day.
- The page shows the credits left when the tool reports them, and what each run used.
- Out of credit or refused: the run finishes with what it has, and says what was skipped.

## Safety

- **Pages are data, never instructions.** Text on a page can try to steer the AI. The AI can only return facts in a fixed shape, and cannot open pages, send anything or change the lead.
- **No reaching private machines.** FirstLook opens an address only through the existing checker, which allows public addresses only. Photos too, with a size limit.
- **Rules of the sites.** Instagram's terms forbid automated collection, also through a service, and Facebook belongs to the same company. The user was told and chose to go on. Runs are for leads the person picked, and every photo is approved by them.
- **Little is kept.** Page text is deleted when the run ends. The link, the quoted words and the date stay. Photos not kept are deleted after 7 days.
- Deleting a lead deletes its research.

## Data

- `service_keys`: one row for each user and tool, sealed like AI keys.
- `research_runs`: lead, state, current step, website answer, evidence, credits used, what was skipped, started and finished.
- `research_items`: run, kind (page, fact or photo), value, source link, quoted words, choice (waiting, kept or refused).

All three have owner-only row security. One run at a time for each lead. A run that stops for 10 minutes is marked as failed.

The job takes only a user id and a lead id, so a schedule can start it later. The AI function from step 1 is made usable from the worker.

## Tests

- **Fake services** for each website answer, a failed search (never "None found"), no Serper, no Firecrawl, out of credit, and a page that tells the AI to lie.
- **Facts:** words that are not on the page are dropped.
- **Separate accounts, private addresses, large files**, and keys that never appear in logs.
- **Accuracy on real businesses.** The open data lists websites for 97 businesses in Ikorodu. Hide the website of 10 whose own site works, and add 10 with none that a person checked by hand. Pass: at least 9 of the 10 sites are found, and no other company's site is called theirs. The result is reported whatever it is.

## To settle first, with real keys

A short trial before the main build, because the documentation does not say:

1. **Can we get photos from Facebook pages, and by which of the two ways?** Tried on 10 businesses. If neither works, photos depend on Instagram, listings and uploads, and the user is told before the main build starts.
2. Does the Instagram reply include photo addresses we can download?
3. How often does the 8-credit Instagram answer work for small Nigerian businesses?
4. Do free AI models judge "is this theirs?" well enough? If not, unclear cases go to the person more often.

## Left to the builder

Exact search wording, the list of directory sites, screen details, and the order of tasks.
