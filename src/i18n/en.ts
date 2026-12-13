// English copy. To add a language, copy this file to e.g. is.ts, translate the
// values (keep the keys), and register it in src/i18n/index.ts.
// House rule: no em dashes in visible text.

export const en = {
  locale: 'en',
  meta: {
    title: 'HRAUN · Homes in Reykjavík',
    description: 'Apartments, seaside houses and new developments in Reykjavík, Iceland. Explore five residences and book a viewing in person or by video.',
  },
  skip: 'Skip to content',
  nav: {
    brand: 'HRAUN',
    brandSub: 'Reykjavík Residences',
    index: 'Index',
    close: 'Close index',
    cta: 'Book a viewing',
    scenes: {
      bay: 'The bay',
      inside: 'Inside',
      residences: 'Residences',
      districts: 'Districts',
      iceland: 'Why Iceland',
      buying: 'Buying',
      viewing: 'Viewing',
    },
  },
  hero: {
    title: 'Reykjavík, from the inside.',
    sub: 'Homes in the northernmost capital, from harbour lofts to new-build terraces, shown in person and in your language.',
    secondary: 'See the residences',
  },
  threshold: 'Outside, the wind comes off the bay. Inside, the warmth comes from the ground beneath it.',
  peak: {
    kicker: 'Featured residence',
    title: 'A 1912 townhouse with the lights already on.',
    open: 'Open the residence',
  },
  residences: {
    title: 'Five residences, open now.',
    intro: 'Each one is photographed at the hour it looks best: blue dusk outside, lamps on inside. Choose a window.',
    note: 'Illustrative listings on a concept site. Prices in ISK; euro amounts are approximate, at the ECB rate of 11 December 2026.',
    open: 'View',
    newBuild: 'New build',
    labels: {
      size: 'Size', rooms: 'Rooms', bedrooms: 'Bedrooms', bathrooms: 'Bathrooms',
      built: 'Built', price: 'Price', approx: 'approx.', handover: 'Handover',
    },
    dialog: { close: 'Close', book: 'Book a viewing', features: 'Details' },
  },
  listings: {
    thingholt: {
      name: 'Þingholt Townhouse',
      short: 'A restored 1912 timber house clad in slate-blue corrugated iron, three streets from Tjörnin pond.',
      body: 'Original floorboards, a wood-burning stove and tall windows onto a quiet street. The walled garden faces south and holds the snow all winter.',
      features: ['Restored in 2023, new wiring and geothermal radiators', 'Walled, south-facing garden', 'Wood-burning stove in the living room', 'Five minutes on foot to Laugavegur'],
    },
    loft: {
      name: 'Skólavörðustígur Loft',
      short: 'A top-floor loft in a 1934 building on the street that climbs to Hallgrímskirkja.',
      body: 'Sloped white ceilings, exposed timber beams and a long dormer window over the rooftops towards the harbour.',
      features: ['Dormer window facing the harbour', 'Renovated kitchen in matte charcoal', 'Shared bike room and storage', 'No lift: three flights of stairs'],
    },
    shore: {
      name: 'Ægisíða Shore House',
      short: 'A single-storey house of charred timber and concrete on the coastal path in Vesturbær.',
      body: 'One wall of glass, and the sea on the other side of it. Mount Esja and Snæfellsjökull on a clear day.',
      features: ['Floor-to-ceiling glazing facing the bay', 'Underfloor geothermal heating', 'Hot tub on a sheltered terrace', 'Direct access to the Ægisíða footpath'],
    },
    laugardalur: {
      name: 'Laugardalur Garden House',
      short: 'A 1964 family house among birch trees, renovated with its mid-century character intact.',
      body: 'Terrazzo floors, a teak-lined living room and a picture window onto the garden. The valley pool and botanic garden are a short walk away.',
      features: ['Picture window onto a mature birch garden', 'Restored terrazzo floors', 'Hot tub on the terrace', 'Double garage'],
    },
    hlidarendi: {
      name: 'Hlíðarendi Corner Apartment',
      short: 'A new third-floor corner apartment with windows on two sides.',
      body: 'Open-plan kitchen and living room in pale oak and dark stone. Handover in spring 2027, with finishes still open to choose.',
      features: ['Two aspects: morning and evening light', 'Parking space in the shared garage', 'Balcony with a timber soffit', 'Ten minutes by bike to the centre'],
    },
  },
  districts: {
    title: 'Four neighbourhoods, four ways to live here.',
    intro: 'Reykjavík is small enough to know by name. This is the short version of each.',
    closing: 'Not sure where you belong? Tell us how you live and we will suggest a street.',
    items: {
      midborg: { name: 'Miðborg', tag: 'The old centre', text: 'Corrugated-iron houses on steep streets, with the harbour at the bottom of them. Cafés, galleries and the pond, all on foot. Homes are mostly older and smaller, with character to match.' },
      vesturbaer: { name: 'Vesturbær', tag: 'West, by the sea', text: 'Quiet streets of family houses that end at the shore. The Ægisíða path, the university and Vesturbæjarlaug, the neighbourhood pool.' },
      laugardalur: { name: 'Laugardalur', tag: 'The green valley', text: 'The city’s park valley: Laugardalslaug pool, the botanic garden and sports grounds, with calm houses and gardens around them.' },
      hlidarendi: { name: 'Hlíðarendi', tag: 'New Reykjavík', text: 'A new quarter on the edge of Vatnsmýri, built over the past decade. Apartment blocks around courtyards, close to the university and the centre.' },
    },
  },
  iceland: {
    title: 'Why Iceland',
    items: {
      geothermal: { title: 'Heat from the ground', text: 'About 85% of all houses in Iceland are heated with geothermal energy, carried to radiators and pools through district heating. Winter is long; the warmth inside is steady.', source: 'Government of Iceland' },
      life: { title: 'A city at walking pace', text: 'A capital small enough to cross on foot, with heated outdoor pools across the city and mountains in view from most streets. Nature starts where the bus route ends.' },
      safety: { title: 'Safe, by any measure', text: 'Iceland ranks first on the Global Peace Index 2026, a position it has held every year since 2008.', source: 'Institute for Economics & Peace' },
      investment: { title: 'A considered investment', text: 'Every purchase is registered with the district commissioner, and each property’s official valuation (fasteignamat) is public. We walk you through currency, financing and costs before you commit. We do not promise returns.' },
    },
    sourceLabel: 'Source',
  },
  buying: {
    title: 'Buying in Iceland from abroad',
    intro: 'Foreign buyers can own property here. The steps are clear, and the order matters.',
    steps: [
      { title: 'Get a kennitala', text: 'Every buyer needs an Icelandic ID number. Non-residents receive one through Registers Iceland, usually requested by a bank or lawyer on your behalf.' },
      { title: 'Check your eligibility', text: 'EEA and EFTA citizens buy on the same terms as Icelanders. Non-EEA citizens who are not resident in Iceland need a permit from the Minister of Justice before the purchase.' },
      { title: 'Agree financing first', text: 'Icelandic banks set their own conditions for non-resident borrowers, so start early, or plan to pay with funds transferred from abroad.' },
      { title: 'Make a written offer', text: 'Offers (kauptilboð) go through a licensed agent and become binding once accepted, usually with conditions such as financing.' },
      { title: 'Sign the purchase contract', text: 'The purchase contract (kaupsamningur) is signed and registered, and payments follow the agreed schedule.' },
      { title: 'Pay stamp duty, receive the deed', text: 'Stamp duty is 0.8% of the official valuation, or 0.4% for first-time buyers. After the final payment the deed (afsal) is registered in your name.' },
    ],
    note: 'General guidance, not legal advice. Buyers also pay a registration fee and the agent’s fee; ask us for the full cost sheet for any residence.',
  },
  viewing: {
    title: 'Come in from the cold.',
    text: 'Tell us which home and when. We arrange viewings in person in Reykjavík, or as a live video walk-through wherever you are.',
    form: {
      name: 'Name', email: 'Email', phone: 'Phone (optional)', residence: 'Residence', anyResidence: 'Not sure yet',
      date: 'Preferred date', mode: 'How would you like to view?', inPerson: 'In person', video: 'Video walk-through',
      message: 'Anything we should know? (optional)',
      consent: 'I agree that HRAUN may store these details to arrange my viewing.',
      submit: 'Book a viewing', sending: 'Sending…',
      success: 'Thank you. Your request is saved and an agent will reply by email.',
      demoConsent: 'I understand this is a demo site and my details are not sent or stored.',
      demoSuccess: 'Thank you. This is a demo site, so your request was not sent or stored.',
      error: 'Something went wrong and your request was not saved. Please try again.',
      invalid: 'Please check the highlighted fields.',
    },
  },
  footer: {
    company: 'HRAUN Residences',
    city: 'Reykjavík, Iceland',
    email: 'viewings@hraun-residences.example',
    hours: 'Monday to Friday, 9:00 to 17:00 (GMT)',
    concept: 'Concept site. The company, listings and contact details are illustrative. Imagery generated with FLUX.',
    top: 'Back to the bay',
  },
};

export type Dict = typeof en;
