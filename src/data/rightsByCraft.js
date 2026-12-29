// Which questions the Quote page's Rights step asks for each built-in craft, approved by the owner on 2026-12-29 (docs/rights-by-craft.md, calls 1 to 3):
//   licence  how the work will be used, for how long, and whether the client's competitors are kept out (the freelancer licenses work they still own)
//   usage    how the work will be used (design and writing the client reproduces)
//   none     nothing, so the step is skipped: the work, the time or the object sets the price (goods, services, crew work, code, strategy, work bought outright)
// Keyed by field, then craft name, exactly as src/data/allRoles.js builds them. A craft someone adds themself (My crafts) is not listed and keeps the word
// match crafts used before (src/utils/pricing.js, rightsGroup). Saved jobs find their craft by name, so names here are only ever added to.
export const RIGHTS_BY_FIELD = {
  "Featured Crafts": {
    licence: ["Photography", "Illustration"],
  },
  "Performance And Talent": {
    licence: ["Voice Actor"],
    none: ["Musician / Singer", "Actor / Performer", "Comedian / MC / Host", "Dancer / Choreographer", "DJ / Live Electronic Artist"],
  },
  "Music": {
    none: ["Songwriter / Composer", "Music Producer / Beatmaker", "Audio Engineer / Mixer / Mastering", "Session Musician", "Music Video Director"],
  },
  "Film And Tv": {
    licence: ["Videographer"],
    none: ["Director", "Screenwriter / Script Editor", "Cinematographer / Director of Photography", "Film Editor", "Producer / Line Producer",
      "Casting Director", "Set Designer / Art Director", "Prop Master", "Costume Designer"],
  },
  "Visual And Graphic Arts": {
    licence: ["Graphic Designer", "Illustrator / Storyboard Artist", "Animator / Motion Graphics Artist", "Photographer", "Painter / Artist"],
    none: ["VFX Artist"],
  },
  "Fashion And Styling": {
    none: ["Wardrobe Stylist", "Fashion Designer", "Hair Stylist", "Makeup Artist / SFX Makeup"],
  },
  "Live Events And Production": {
    none: ["Event Producer / Promoter", "Stage Manager", "Lighting Designer / Operator", "Sound Technician / FOH Engineer", "Tour Manager",
      "Rigger / Stagehand", "Pyrotechnics / Special Effects"],
  },
  "Writing And Content": {
    licence: ["Content Creator / Influencer"],
    usage: ["Entertainment Journalist / Writer"],
    none: ["Publicist / PR Specialist", "Social Media Manager", "Podcast Producer"],
  },
  "Business And Management": {
    none: ["Talent Agent", "Artist Manager", "Entertainment Lawyer", "Business Manager / Accountant", "A&R Representative"],
  },
  "Tech And Digital": {
    usage: ["Creative Coder / Interactive Artist", "Data Visualization Designer"],
    none: ["Web Developer (Media / Streaming)", "Streaming Platform Manager", "Game Designer / Developer", "Mobile App Developer",
      "Front-End Developer", "Shopify / No-Code Developer"],
  },
  "Education And Coaching": {
    usage: ["Online Course Creator"],
    none: ["Acting Coach", "Vocal Coach", "Instrument Teacher", "Dance Instructor", "Tutor", "Fitness / Wellness Coach",
      "Public Speaker / Workshop Facilitator", "Art Teacher"],
  },
  "Cosmetology": {
    none: ["Hair Stylist", "Makeup Artist", "Nail Technician"],
  },
  "Culinary Arts": {
    usage: ["Recipe Developer"],
    none: ["Private Chef / Caterer", "Baker / Cake Designer", "Food Stylist", "Bartender / Mixologist"],
  },
  "Creator Economy": {
    licence: ["YouTuber / Video Creator", "Twitch / Livestreamer", "UGC Creator", "Short-Form Video Creator", "Brand Ambassador"],
    usage: ["Newsletter Writer / Blogger", "Podcast Host"],
    none: ["Community Manager"],
  },
  "Design And UX": {
    usage: ["Packaging Designer", "Lettering / Type Designer"],
    none: ["UI / UX Designer", "Product Designer", "Web Designer", "Brand Identity Designer", "Presentation / Pitch Deck Designer"],
  },
  "Games And 3D": {
    usage: ["3D Artist / Modeler", "Game Artist (2D / Pixel)", "Game Audio / Sound Designer"],
    none: ["Level Designer", "Technical Artist", "AR / VR Developer"],
  },
  "Audio And Voice": {
    usage: ["Audio Branding / Jingle Writer"],
    none: ["Audiobook Narrator", "Podcast Editor", "Sound Designer / Foley", "Transcription & Captioning"],
  },
  "Writing And Publishing": {
    usage: ["Copywriter"],
    none: ["Editor / Proofreader", "Translator / Interpreter", "Technical Writer", "Ghostwriter", "Author / Book", "Grant Writer", "Speechwriter"],
  },
  "Makers And Crafts": {
    none: ["Ceramicist / Potter", "Jeweler", "Woodworker / Furniture Maker", "Textile / Fiber Artist", "Leatherworker",
      "Printmaker / Screen Printer", "Candle & Soap Maker", "Glass Artist"],
  },
  "Body Art And Beauty": {
    none: ["Tattoo Artist", "Piercer", "Henna Artist", "Lash / Brow Artist"],
  },
  "Architecture And Interiors": {
    usage: ["Architectural Visualizer"],
    none: ["Interior Designer", "Home Stager", "Landscape Designer", "Architect / Drafter"],
  },
  "Weddings And Events Design": {
    none: ["Wedding Planner", "Florist / Floral Designer", "Event Decor Stylist", "Calligrapher", "Wedding Officiant"],
  },
  "Photo And Video Services": {
    licence: ["Wedding Photographer", "Real Estate Photographer", "Product Photographer", "Drone Pilot"],
    none: ["Photo Retoucher", "Video Editor (YouTube / Social)"],
  },
  "Graphic Design And Visual Communication": {
    licence: ["Brand Motion Designer (Logo Animation / Social)"],
    usage: ["Editorial / Layout Designer", "Book Cover Designer", "Social Media Graphic Designer", "Thumbnail & Channel Art Designer",
      "Poster / Flyer / Event Designer", "Infographic / Information Designer", "Digital Ad / Banner Designer", "Signage / Wayfinding Designer",
      "Exhibit / Trade Show Designer", "Icon / Sticker / Merch Designer", "Pattern / Surface Designer", "Stationery / Greeting Card Designer",
      "Menu / Restaurant Graphics Designer", "Mascot / Character Designer"],
    none: ["Logo Designer", "Brand Guidelines / Visual Identity Designer", "Art Director", "Creative Director (Freelance)",
      "Print Production / Prepress Artist"],
  },
  "Print Services": {
    none: ["Flyer Printing", "Poster Printing (Large Format)", "Art Print / Poster Print Seller", "Flyer & Poster Distribution"],
  },
  "Marketing And Advertising": {
    licence: ["Video Ad Producer / Creative"],
    usage: ["Advertising Copywriter / Creative Concept", "Direct Response / Funnel Copywriter"],
    none: ["Marketing Strategist / Consultant", "Fractional CMO", "Brand Strategist", "SEO Specialist", "Paid Ads Manager (PPC / Paid Social)",
      "Email Marketing Specialist", "Content Marketing Strategist", "Influencer Marketing Manager", "PR Specialist / Publicist",
      "Growth Marketer / CRO Specialist", "Marketing Analyst", "Marketing Automation / CRM Specialist", "Product Marketing / Launch Manager",
      "Affiliate / Partnerships Manager", "Media Buyer / Planner", "Brand Naming / Verbal Identity Writer", "Customer Research Specialist",
      "Agency Account Manager / Executive"],
  },
};
