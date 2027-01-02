# Which kinds of business FirstLook searches for

Chosen on 2027-01-01. The list is in `apps/api/app/services/finder/trades.py`, and the words people see are in
`apps/web/src/lib/kinds.ts` and `labels.ts`.

A kind is on the list when both are true:

1. **It can pay.** One customer, student, guest or contract is worth a lot to it.
2. **A website takes work off it.** It answers the same questions by hand every day, or takes bookings, fees, quotes
   or listings over chat. That work can grow into a dashboard later.

## The list

Counted in Overture Maps for three boxes in Lagos (Ikeja, Lekki and Ikorodu), for businesses with a phone, email or
social page. "Lists no website" is what the open data says before FirstLook looks for itself, so the true share is lower.

| Kind | Found | Lists no website | iSabi | Realweyinmi |
| --- | --- | --- | --- | --- |
| Private schools | 1,055 | 60% | ₦470k to ₦870k | ₦450k to ₦1.2m |
| Real estate | 1,304 | 46% | ₦440k to ₦840k | ₦500k to ₦1.5m |
| Hotels and short-lets | 863 | 56% | ₦430k to ₦790k | ₦600k to ₦1.8m |
| Event centres | 502 | 71% | – | – |
| Hospitals and clinics | 461 | 47% | ₦410k to ₦760k | ₦600k to ₦1.7m |
| Travel and car hire | 431 | 44% | – | – |
| Builders and architects | 351 | 45% | – | – |
| Training institutes | 324 | 34% | – | – |
| Car dealers | 276 | 64% | – | – |
| Logistics and cargo | 238 | 43% | ₦490k to ₦920k | – |
| Furniture and interiors | 234 | 58% | – | – |
| Law firms | 149 | 36% | ₦440k to ₦830k | – |
| Accountants and consultants | 139 | 32% | – | – |
| Solar, security and cooling | 85 | 38% | – | – |

Prices are what two Nigerian guides quote for that kind of website: [iSabi][1] and [Realweyinmi][2]. Both sell
websites, so treat them as asking prices. A dash means neither names that kind.

## Sectors

Added on 2027-01-02. A sector is narrower than a lead's type, and decides it. The twelve are in
`apps/api/app/services/sectors.py`, with the first words of their pages. The layout of each page is in
`apps/web/src/lib/sectors.ts`. All of them can be searched, added by hand, or named in the `niche` column of a CSV file.

Two kinds were added to the search for them, and two were widened. Counted around Lagos and Abeokuta (longitude 3.0 to
3.95, latitude 6.38 to 7.25) in release 2026-12-16.0, before removing places without contact details:

| Kind | Found | Note |
| --- | --- | --- |
| Quarries and aggregates | about 15 | Open data hardly lists them. Add them by hand or from a CSV file |
| Manufacturing | over 600 | Some are traders that list themselves as manufacturers |
| Car workshops | about 280 | Now part of car dealers |
| Energy companies | about 350 | Now part of solar. Some sell fuel |

## Left out

The prices are from the guides. The rest of this table is judgement, not measured.

| Kind | Why |
| --- | --- |
| Salons, barbers, spas | The lowest quoted price of any kind (₦210k to ₦430k at iSabi), and most are very small |
| Restaurants and bars | Quoted at ₦340k to ₦610k, but the open data is mostly small kitchens and bars |
| Churches and mosques | The largest group in the data, but a committee decides, and there is no sale to earn the money back |
| Public schools, general hospitals, police, ministries | A freelancer cannot sell to them. They are removed by name |

Leads can still be added by hand for any of these.

## Google ratings

The rating comes from Google Maps through the person's own Serper key. One lookup costs 3 credits, as seen in an
[unofficial reference][3]. It has not been tried with a real key yet.

| What Google shows | What FirstLook says | Why |
| --- | --- | --- |
| 4.0 or more, from 20 reviews or more | Busy and well rated | They have customers, so they can likely pay. Listed first |
| Fewer than 20 reviews | Few reviews | A problem they can see. A website can ask for reviews |
| Below 4.0 | Low rating | A website does not fix poor service, so ask first |
| No listing | Not found on Google Maps | Could be another name, so it is never stated to the business |

The limits of 20 reviews and 4 stars follow BrightLocal's 2026 survey of 1,002 adults **in the United States**. In it,
31% only use businesses with 4.5 stars or more ([PinMeTo][4]). The figures of 68% for 4 stars and 47% for 20 reviews
were found only in summaries. None of these may be quoted to a Nigerian business as a fact about its customers.

Ratings are forgotten after 30 days, and messages only repeat numbers from the last 30 days. Google's terms limit how
its data is stored and shown, and Serper is not a Google product. Look at this again before charging for FirstLook.

[1]: https://isabi.com.ng/cost/website
[2]: https://www.realweyinmi.org/website-cost-nigeria
[3]: https://gist.github.com/eric6356/abe459018387c5419d103244c9daf5d7
[4]: https://www.pinmeto.com/news/brightlocal-local-consumer-review-survey-2026/
