# Usage rights by craft: calls 1 to 3 built

**Status, 29 December 2026.** The owner chose calls 1 to 3 below, and they are built: each built-in craft's group is the one in the appendix (`src/data/rightsByCraft.js`, read by `rightsGroup`, `asksUsage` and `rightsFor` in `src/utils/pricing.js`), a craft with no usage question skips the Rights step and has six steps, and a usage answer left on the form (a client's default, an earlier craft's, a reopened quote's) no longer prices those crafts. Saved jobs, their invoices and PDFs keep the prices they were saved with. Templates keep their stored answer but don't show it for those crafts. **Not chosen:** call 4 (a way of charging that already prices the use still gets its craft's questions) and call 5 (Kept out still adds ×1.5 under Sole use). The text below is the proposal as it was reviewed.

Branch `claude/musing-cerf-9698dc`. Nothing here changes a price: this is for the owner to decide. Prices below are fair prices from the app's own engine (`calcPrice`) at each craft's starter rate, Standard complexity, an Individual client, one revision, no rush, no supplies or travel.

## What is wrong today

- **Every craft is asked "How will it be used?", and the answer multiplies the price.** Personal ×1, Commercial ×1.6, Merch/Print ×1.9, Sole use ×2.5. For a baker, a tattoo artist or a tutor the question means nothing, but picking an answer still moves the price, and the Price step then calls part of it a licence. Checked in the app: a 6-inch custom cake ($105) quoted for Commercial use comes to $168, shown as "Creative fee $105 · Usage licence $63".
- **The licence questions (term and competitors) follow a word match, not the trade.** `hasLicensing` in `src/utils/pricing.js` says yes for two whole fields (Film And Tv, Visual And Graphic Arts) and for any craft whose name contains photo, video, film, cinemat, illustrat, director, editor or animat: 33 of 182 crafts. That catches crew and services that license nothing (a prop master, a casting director, a proofreader through "editor", a photo retoucher, an art director). It misses trades that do price by use and time (voice actors, creators and influencers, UGC creators).
- The licence questions can multiply a crew rate several times: a 5-day prop master at $300 a day, priced "Commercial, 3 years, competitors kept out", comes to $5,760 for $1,500 of days. They can also cut a price below the work: a proofreader's "30 days" licence brings 20,000 words at 3 cents ($600) down to $480.

The 11 December critique scored "Match with the real world" 2 out of 4 for this reason.

## The proposal: three kinds of craft

1. **Licence: ask usage, licence term and competitors** (21 crafts). The freelancer makes images, footage, animation, a recorded voice or creator content that the client will publish, keeps the copyright, and the trade prices it by how it is used, for how long, and whether competitors are kept out.
2. **Usage only: ask how it will be used** (31 crafts, exactly what non-licence crafts see today). This is design and writing that the client will reproduce. Personal, business, merchandise or sole use changes the fee, but the trade does not usually sell it as a licence for a set time. That last part is my judgment, not something a source says.
3. **No usage question** (130 crafts). The work, the time or the object sets the price: goods, in-person services, live performance, crew work, code, strategy and admin, and writing the client owns outright.

The rule, in two questions: *Does the client copy or publish something the freelancer made and still owns?* If not, there is no usage question. *Does that trade sell it for a set time, with exclusivity as a separate fee?* If yes, it is Licence; if not, Usage only.

### The evidence

- **Photography.** Commercial work is priced as a creative fee plus a licence fee set by the scope and volume of use. No universal rate exists, but use is the basis. ([Fstoppers, pricing commercial photography: licence fees](https://fstoppers.com/business/guide-pricing-commercial-photography-part-4-license-fees-8713), [Masterfile, licensing explained](https://masterfile.com/info/products/licensing-explained.html), [ASMP paperwork share example](https://www.asmp.org/paperwork-share-examples/academic-instituion-dwight/))
- **Illustration and design.** AIGA's guide says illustration fees follow how the work is used and how exclusive that use is. The Graphic Artists Guild describes an all-rights buyout as one payment for every use. ([AIGA, Use of Illustrations, copy hosted by CUNY](https://openlab.citytech.cuny.edu/xzeng-eportfolio/files/2024/07/AIGA-Busines_Ethics-47556733-Use-of-illustrations-1-MB.pdf), [Graphic Artists Guild contract glossary](https://graphicartistsguild.org/contract-glossary), [the Guild's Handbook](https://graphicartistsguild.org/product/the-graphic-artists-guild-handbook-pricing-ethical-guidelines/))
- **Voice.** The GVAA rate guide prices broadcast voice-over by usage term (for example 6 months or 1 year). Voices.com says broadcast jobs are priced by usage, and a renewal is owed when the term ends. ([GVAA rate guide](https://globalvoiceacademy.com/gvaa-rate-guide-2/), [Voices.com rates](https://www.voices.com/rates), [Voices.com blog](https://www.voices.com/blog/?p=31875))
- **Creators.** Usage rights and category exclusivity are priced as their own lines on top of the creation fee, usually by duration. "In perpetuity" is flagged as a red flag. ([Digiday](https://digiday.com/marketing/marketers-say-usage-rights-are-driving-up-the-price-to-work-with-creators/), [impact.com](https://impact.com/influencer/how-much-to-charge-for-usage-rights-influencer/), [Toptal, usage rights](https://www.toptal.com/creator/post/usage-rights-for-creators), [Toptal, exclusivity clauses](https://www.toptal.com/creator/post/influencer-exclusivity-clause), [Influencer Marketing Hub](https://influencermarketinghub.com/influencer-usage-rights/)). The app's own UGC Creator already offers "Usage / Whitelisting (30 days)" as a way of charging.
- **Tattoo.** Priced as a shop minimum plus an hourly rate, with design time usually inside the hourly rate. Nothing depends on use. ([Porter](https://getporter.io/blog/tattoo-pricing-guide-2025), [Needle Supply](https://needlesupply.com/blogs/news/tattoo-artist-pricing-explained-deposits-tipping-and-experience-tiers-2026-guide), [a tattoo shop's own pricing page](https://tattoo34pdx.squarespace.com/tattoo-info))
- **Cakes.** Priced per serving or by size, plus decoration. A café or shop that resells the cakes pays a *lower* wholesale price, the opposite of Commercial ×1.6. ([Jotform](https://www.jotform.com/blog/how-to-charge-for-cakes/), [Toast](https://pos.toasttab.com/blog/on-the-line/how-to-price-baked-goods), [Bizfluent](https://bizfluent.com/what-is-the-standard-markup-of-wholesale-cakes-for-restaurants.html))
- **Film and TV crew.** A contribution to a film can be a work made for hire under a written agreement, so the production owns it. The app already prices crew by the day or the project. ([US Copyright Office, Circular 30](https://www.copyright.gov/circs/circ30.pdf), [17 U.S.C. § 101](https://www.law.cornell.edu/uscode/text/17/101))
- **Makeup and styling.** Rates differ for bridal, editorial and commercial work. The app already offers those as separate ways of charging, so a usage answer would count the difference twice. ([Practice Test Geeks salary guide](https://practicetestgeeks.com/mua/makeup-artist-salary), a rough source)

On source quality: the tattoo, cake, creator and makeup figures come mostly from vendor and marketing blogs. They are good enough to say *how* each trade prices, not *what* it charges. No figure here changes a multiplier.

## What moves: 137 of 182 crafts

- **Gain the licence questions (6):** Voice Actor, Content Creator / Influencer, UGC Creator, Twitch / Livestreamer, Brand Ambassador, Drone Pilot.
- **Lose the licence questions, keep usage (1):** Editorial / Layout Designer (caught by "editor" in "Editorial").
- **Lose the step, from licence (17):** Director, Screenwriter / Script Editor, Cinematographer / Director of Photography, Film Editor, Producer / Line Producer, Casting Director, Set Designer / Art Director, Prop Master, Costume Designer, Music Video Director, VFX Artist, Podcast Editor, Editor / Proofreader, Photo Retoucher, Video Editor (YouTube / Social), Art Director, Creative Director (Freelance).
- **Lose the step, from usage only (113):** by field: Marketing And Advertising 18, Education And Coaching 8, Makers And Crafts 8, Live Events And Production 7, Tech And Digital 6, Writing And Publishing 6, Performance And Talent 5, Business And Management 5, Design And UX 5, Weddings And Events Design 5, Music 4, Fashion And Styling 4, Culinary Arts 4, Body Art And Beauty 4, Architecture And Interiors 4, Print Services 4, Writing And Content 3, Cosmetology 3, Games And 3D 3, Audio And Voice 3, Graphic Design And Visual Communication 3, Creator Economy 1. Every craft is listed in the appendix.
- **Unchanged (45):** 15 keep the licence questions (photographers, illustrators, designers, animators, painters, videographers, YouTube and short-form creators, Brand Motion Designer, Video Ad Producer) and 30 keep usage only.

## Before and after

A quote left at the defaults (Personal, 1 year, competitors allowed) prices the same in all three groups. Prices move only where someone picked another answer.

**Crafts that would lose the question.** Today's price for each usage answer, and the proposed price:

| Quote | Rate × quantity | Personal (default) | Commercial | Merch/Print | Sole use | Proposed |
|---|---|---:|---:|---:|---:|---:|
| Wedding cake | $450 per cake × 1 | $450 | $720 | $855 | $1,125 | $450 |
| Cupcakes | $42 per dozen × 4 | $168 | $269 | $319 | $420 | $168 |
| Tattoo, 3 hours | $150 per hour × 3 | $450 | $720 | $855 | $1,125 | $450 |
| Bridal makeup | $180 per event × 1 | $180 | $288 | $342 | $450 | $180 |
| Private dinner for 8 | $75 per person × 8 | $600 | $960 | $1,140 | $1,500 | $600 |
| Tutoring, 4 hours | $45 per hour × 4 | $180 | $288 | $342 | $450 | $180 |
| Commissioned pot | $120 per piece × 1 | $120 | $192 | $228 | $300 | $120 |

**Crew and services that are asked the licence questions today:**

| Quote | Rate × quantity | Answers | Today | Usage answer alone | Proposed |
|---|---|---|---:|---:|---:|
| Prop master, 5 days | $300 per day × 5 | Commercial, 3 years, competitors kept out | $5,760 | $2,400 | $1,500 |
| Commercial casting | $1,500 per project | Commercial, Perpetual | $7,200 | $2,400 | $1,500 |
| Proofreading | $0.03 per word × 20,000 | Commercial, 30 days | $480 | $960 | $600 |
| Indie producer | $5,000 flat fee | Commercial, 1 year, competitors kept out | $12,000 | $8,000 | $5,000 |

**Crafts that would gain the licence questions:** at the defaults, the price is the same.

| Quote | Rate × quantity | Today (Commercial) | Proposed (Commercial, 1 year, competitors allowed) |
|---|---|---:|---:|
| Voice actor, 2 finished minutes | $100 per minute × 2 | $320 | $320 |
| UGC videos | $150 per video × 3 | $720 | $720 |
| Drone cinematic day | $1,100 per day × 1 | $1,760 | $1,760 |

## Calls to make

1. **The groups.** Each craft's group is my call, made against the rule and the evidence above. The ones I am least sure of:
   - Into Licence on creator-industry sources: Twitch / Livestreamer and Brand Ambassador.
   - Into Licence as aerial photo and video: Drone Pilot.
   - To no question, because they are bought outright: Logo Designer, Brand Identity Designer, Brand Guidelines / Visual Identity Designer and Brand Naming / Verbal Identity Writer.
   - To no question, because the guild minimums and sales set the price: Screenwriter / Script Editor.
   - Kept at usage only because the case either way is thin: Online Course Creator, Recipe Developer, Podcast Host, Newsletter Writer / Blogger, Pattern / Surface Designer and Audio Branding / Jingle Writer.

   The appendix marks every craft that moves.
2. **No question: skip the step, or keep a stop that says so?** Recommended: skip it, so those crafts have six steps. A stop that asks nothing is one more press for 130 crafts, and a question that never matters teaches people to stop reading questions. Nothing in the copy promises seven steps, and the step status already counts from the list.
3. **Saved quotes, templates and clients that carry a usage answer** for a craft that loses the question. Saved jobs keep their saved price either way. Re-quoting one would drop the multiplier, so the new price would be lower. Recommended: let it drop, since the answer never fitted that craft. A client's usage default (Helix's "Sole use", for instance) would simply not apply to those crafts.
4. **Ways of charging that already price the use.** Today a usage answer multiplies these again. A share of a deal is turned into a rate first, and the usage multiplier applies to it like any other rate.
   - The rate is a licence or a buyout:
     - Photography and Photographer: "Licensing Fee" (per image use).
     - UGC Creator: "Usage / Whitelisting (30 days)".
     - Lettering / Type Designer: "Font Licence".
     - Songwriter / Composer: "Sync Licensing" and "Work-for-Hire (jingle/ad)" (a flat buyout).
     - Musician / Singer: "Licensing / Royalties" (per use).
     - DJ / Live Electronic Artist: "Music Licensing (original tracks)".
     - Music Producer / Beatmaker: "Beat Lease (non-exclusive)" and "Beat Exclusive Sale".
     - Actor / Performer: "Commercial Buyout".
   - The rate is a share of what the work earns, which already grows with its use:
     - Pattern / Surface Designer: "Licensing Royalty".
     - Author / Book: "Royalty Rate".
     - Audiobook Narrator: "Royalty Share (ACX)".
     - Fashion Designer: "Licensing Deal".
     - Songwriter / Composer: "Publishing Royalties".
     - Music Producer / Beatmaker: "Points (royalty backend)".
     - Director and Producer / Line Producer: "Back-End Points".
     - A&R Representative: "Points on Signed Artists".

   Recommended: for these ways of charging, the rate already covers the use, so ask nothing. The craft's other ways of charging keep the craft's group. This matters most for the crafts that keep a usage question under call 1: Photography, Photographer, UGC Creator, Lettering / Type Designer and Pattern / Surface Designer. Prices change only where someone picked a usage answer other than Personal.
5. **Sole use with competitors kept out** charges ×2.5 then ×1.5 (×3.75) for one promise. The Rights step now says "Sole use already keeps competitors out." Recommended: Kept out adds nothing under Sole use. A photography day at $1,000 with Sole use for 1 year is $3,750 with Kept out today and would be $2,500. An illustration at $100 would go from $375 to $250.

## What it does not touch

- No multiplier changes. Personal ×1, Commercial ×1.6, Merch/Print ×1.9 and Sole use ×2.5 stay. So do the terms (30 days ×0.5, 1 year ×1, 3 years ×1.6, Perpetual ×3) and competitors kept out (×1.5).
- Saved jobs keep the price they were saved with, and so do their invoices and PDFs.
- The landing's worked example (a Commercial photography day, 1 year) stays a licence quote.

## Where it would show

- **Quote:** which questions the Rights step asks, and whether the rail has that stop. On the Price step: the breakdown rows ("Usage · …", "Licence term · …", "Competitors kept out"), the summary chip, the "Creative fee / Usage licence" figures and the "Usage:" line in Copy quote.
- **Invoice:** the "Usage licence" line (made only when a term was picked) and the usage words in the line notes.
- **Clients and Templates:** usage defaults stay stored. A craft with no usage question doesn't use them.
- **The classic calculator (`?classic=1`):** the same rule.

## How it would be built

- In `src/utils/pricing.js`, `hasLicensing(category, roleName)` becomes a lookup that returns licence, usage or none. It would read a table of the 182 craft names (the appendix below) and the short list of ways of charging in call 4. A craft someone adds themself keeps today's word match.
- The price and the saved job pass the usage answer only when the group is not "none". That is how the term and competitors are already passed only for licence crafts (`App.jsx` where the price is worked out and where the job is saved, and `PriceStation.jsx`).
- The files touched: `pricing.js`, `WhoRights.jsx` (the Rights step), `PriceStation.jsx`, `QuoteJourney.jsx` (only if the step is skipped), `App.jsx`, `quoteText.js` and `CalcScreen.jsx`. Branch `maths/one-client-rate` also edits `pricing.js`, `PriceStation.jsx`, `WhoRights.jsx` (the Who step) and `CalcScreen.jsx`, so this should be built after that branch lands.

## Appendix: every craft

A star marks a craft whose group would change.

- **Featured Crafts** (2). Licence: Photography, Illustration.
- **Performance And Talent** (6). Licence: Voice Actor*. No usage question: Musician / Singer*, Actor / Performer*, Comedian / MC / Host*, Dancer / Choreographer*, DJ / Live Electronic Artist*.
- **Music** (5). No usage question: Songwriter / Composer*, Music Producer / Beatmaker*, Audio Engineer / Mixer / Mastering*, Session Musician*, Music Video Director*.
- **Film And Tv** (10). Licence: Videographer. No usage question: Director*, Screenwriter / Script Editor*, Cinematographer / Director of Photography*, Film Editor*, Producer / Line Producer*, Casting Director*, Set Designer / Art Director*, Prop Master*, Costume Designer*.
- **Visual And Graphic Arts** (6). Licence: Graphic Designer, Illustrator / Storyboard Artist, Animator / Motion Graphics Artist, Photographer, Painter / Artist. No usage question: VFX Artist*.
- **Fashion And Styling** (4). No usage question: Wardrobe Stylist*, Fashion Designer*, Hair Stylist*, Makeup Artist / SFX Makeup*.
- **Live Events And Production** (7). No usage question: Event Producer / Promoter*, Stage Manager*, Lighting Designer / Operator*, Sound Technician / FOH Engineer*, Tour Manager*, Rigger / Stagehand*, Pyrotechnics / Special Effects*.
- **Writing And Content** (5). Licence: Content Creator / Influencer*. Usage only: Entertainment Journalist / Writer. No usage question: Publicist / PR Specialist*, Social Media Manager*, Podcast Producer*.
- **Business And Management** (5). No usage question: Talent Agent*, Artist Manager*, Entertainment Lawyer*, Business Manager / Accountant*, A&R Representative*.
- **Tech And Digital** (8). Usage only: Creative Coder / Interactive Artist, Data Visualization Designer. No usage question: Web Developer (Media / Streaming)*, Streaming Platform Manager*, Game Designer / Developer*, Mobile App Developer*, Front-End Developer*, Shopify / No-Code Developer*.
- **Education And Coaching** (9). Usage only: Online Course Creator. No usage question: Acting Coach*, Vocal Coach*, Instrument Teacher*, Dance Instructor*, Tutor*, Fitness / Wellness Coach*, Public Speaker / Workshop Facilitator*, Art Teacher*.
- **Cosmetology** (3). No usage question: Hair Stylist*, Makeup Artist*, Nail Technician*.
- **Culinary Arts** (5). Usage only: Recipe Developer. No usage question: Private Chef / Caterer*, Baker / Cake Designer*, Food Stylist*, Bartender / Mixologist*.
- **Creator Economy** (8). Licence: YouTuber / Video Creator, Twitch / Livestreamer*, UGC Creator*, Short-Form Video Creator, Brand Ambassador*. Usage only: Newsletter Writer / Blogger, Podcast Host. No usage question: Community Manager*.
- **Design And UX** (7). Usage only: Packaging Designer, Lettering / Type Designer. No usage question: UI / UX Designer*, Product Designer*, Web Designer*, Brand Identity Designer*, Presentation / Pitch Deck Designer*.
- **Games And 3D** (6). Usage only: 3D Artist / Modeler, Game Artist (2D / Pixel), Game Audio / Sound Designer. No usage question: Level Designer*, Technical Artist*, AR / VR Developer*.
- **Audio And Voice** (5). Usage only: Audio Branding / Jingle Writer. No usage question: Audiobook Narrator*, Podcast Editor*, Sound Designer / Foley*, Transcription & Captioning*.
- **Writing And Publishing** (8). Usage only: Copywriter. No usage question: Editor / Proofreader*, Translator / Interpreter*, Technical Writer*, Ghostwriter*, Author / Book*, Grant Writer*, Speechwriter*.
- **Makers And Crafts** (8). No usage question: Ceramicist / Potter*, Jeweler*, Woodworker / Furniture Maker*, Textile / Fiber Artist*, Leatherworker*, Printmaker / Screen Printer*, Candle & Soap Maker*, Glass Artist*.
- **Body Art And Beauty** (4). No usage question: Tattoo Artist*, Piercer*, Henna Artist*, Lash / Brow Artist*.
- **Architecture And Interiors** (5). Usage only: Architectural Visualizer. No usage question: Interior Designer*, Home Stager*, Landscape Designer*, Architect / Drafter*.
- **Weddings And Events Design** (5). No usage question: Wedding Planner*, Florist / Floral Designer*, Event Decor Stylist*, Calligrapher*, Wedding Officiant*.
- **Photo And Video Services** (6). Licence: Wedding Photographer, Real Estate Photographer, Product Photographer, Drone Pilot*. No usage question: Photo Retoucher*, Video Editor (YouTube / Social)*.
- **Graphic Design And Visual Communication** (20). Licence: Brand Motion Designer (Logo Animation / Social). Usage only: Editorial / Layout Designer*, Book Cover Designer, Social Media Graphic Designer, Thumbnail & Channel Art Designer, Poster / Flyer / Event Designer, Infographic / Information Designer, Digital Ad / Banner Designer, Signage / Wayfinding Designer, Exhibit / Trade Show Designer, Icon / Sticker / Merch Designer, Pattern / Surface Designer, Stationery / Greeting Card Designer, Menu / Restaurant Graphics Designer, Mascot / Character Designer. No usage question: Logo Designer*, Brand Guidelines / Visual Identity Designer*, Art Director*, Creative Director (Freelance)*, Print Production / Prepress Artist*.
- **Print Services** (4). No usage question: Flyer Printing*, Poster Printing (Large Format)*, Art Print / Poster Print Seller*, Flyer & Poster Distribution*.
- **Marketing And Advertising** (21). Licence: Video Ad Producer / Creative. Usage only: Advertising Copywriter / Creative Concept, Direct Response / Funnel Copywriter. No usage question: Marketing Strategist / Consultant*, Fractional CMO*, Brand Strategist*, SEO Specialist*, Paid Ads Manager (PPC / Paid Social)*, Email Marketing Specialist*, Content Marketing Strategist*, Influencer Marketing Manager*, PR Specialist / Publicist*, Growth Marketer / CRO Specialist*, Marketing Analyst*, Marketing Automation / CRM Specialist*, Product Marketing / Launch Manager*, Affiliate / Partnerships Manager*, Media Buyer / Planner*, Brand Naming / Verbal Identity Writer*, Customer Research Specialist*, Agency Account Manager / Executive*.
