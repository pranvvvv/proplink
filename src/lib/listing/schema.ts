// Listing categories and the questions the agent asks for each one.
// The same schema drives the chat agent, the edit form and the public page.

export type FieldType =
  | "text" | "longtext" | "number" | "price" | "area" | "choice" | "multi"
  | "yesno" | "date" | "phone" | "email" | "floor" | "media";

export type MediaKind = "photo" | "video" | "doc" | "floorplan";

export type MediaRef = {
  id: string;
  kind: MediaKind;
  url: string;
  name: string;
  label?: string;
  mime: string;
  size: number;
};

export type AreaValue = { value: number; unit: string };
export type FloorValue = { floor: string; total?: number };

export type ListingData = Record<string, unknown> & {
  photos?: MediaRef[];
  videos?: MediaRef[];
  documents?: MediaRef[];
  floorplans?: MediaRef[];
};

export type Section =
  | "basics" | "location" | "details" | "pricing" | "amenities"
  | "media" | "story" | "contact";

export const SECTION_LABELS: Record<Section, string> = {
  basics: "Basics",
  location: "Location",
  details: "Property details",
  pricing: "Pricing",
  amenities: "Amenities",
  media: "Photos, videos & documents",
  story: "Description & notes",
  contact: "Contact",
};

export type Field = {
  key: string;
  label: string;
  ask: string;
  type: FieldType;
  section: Section;
  options?: string[];
  optional?: boolean;
  allowCustom?: boolean; // multi: accept values outside options
  mediaKind?: MediaKind;
  placeholder?: string;
  hint?: string;
  when?: (d: ListingData) => boolean;
};

export type CategoryId =
  | "apartment-sale" | "apartment-rent" | "house-sale" | "house-rent" | "plot-sale"
  | "commercial-sale" | "commercial-rent" | "pg" | "project";

export type Category = {
  id: CategoryId;
  label: string;
  short: string;
  emoji: string;
  deal: "sale" | "rent" | "pg" | "project";
  kind: "residential" | "plot" | "commercial" | "pg" | "project";
  blurb: string;
};

export const CATEGORIES: Category[] = [
  { id: "apartment-sale", label: "Sell a Flat / Apartment", short: "Flat for sale", emoji: "🏢", deal: "sale", kind: "residential", blurb: "Resale or ready flats" },
  { id: "apartment-rent", label: "Rent out a Flat / Apartment", short: "Flat for rent", emoji: "🔑", deal: "rent", kind: "residential", blurb: "Find tenants faster" },
  { id: "house-sale", label: "Sell a Villa / Independent House", short: "House for sale", emoji: "🏡", deal: "sale", kind: "residential", blurb: "Villas, row houses, bungalows" },
  { id: "house-rent", label: "Rent out a Villa / House", short: "House for rent", emoji: "🏠", deal: "rent", kind: "residential", blurb: "Independent homes on rent" },
  { id: "plot-sale", label: "Sell a Plot / Land", short: "Plot for sale", emoji: "📐", deal: "sale", kind: "plot", blurb: "Residential, commercial, farm land" },
  { id: "commercial-sale", label: "Sell Commercial Space", short: "Commercial sale", emoji: "🏬", deal: "sale", kind: "commercial", blurb: "Office, shop, showroom, warehouse" },
  { id: "commercial-rent", label: "Lease Commercial Space", short: "Commercial lease", emoji: "🗝️", deal: "rent", kind: "commercial", blurb: "Offices and shops on lease" },
  { id: "pg", label: "PG / Co-living", short: "PG / Co-living", emoji: "🛏️", deal: "pg", kind: "pg", blurb: "Beds, rooms and meals" },
  { id: "project", label: "New Project Launch", short: "New project", emoji: "🏗️", deal: "project", kind: "project", blurb: "For developers & channel partners" },
];

export const categoryById = (id: string | undefined) => CATEGORIES.find((c) => c.id === id);

const RES_AMENITIES = [
  "Lift", "Power Backup", "24x7 Security", "CCTV", "Gym", "Swimming Pool", "Club House",
  "Children's Play Area", "Park / Garden", "Intercom", "Piped Gas", "Rainwater Harvesting",
  "Visitor Parking", "Fire Safety", "Jogging Track", "Indoor Games", "24x7 Water", "EV Charging",
  "Pet Friendly", "Gated Society",
];
const COM_AMENITIES = [
  "Lift", "Power Backup", "24x7 Security", "CCTV", "Fire Safety", "Central AC", "Cafeteria",
  "Conference Room", "Reception", "Pantry", "Private Washroom", "Visitor Parking", "24x7 Water",
  "EV Charging", "Wheelchair Access", "High-speed Internet",
];
const PLOT_AMENITIES = [
  "Gated Community", "Water Connection", "Electricity Connection", "Drainage", "Street Lights",
  "Park", "24x7 Security", "Compound Wall", "Club House", "Paved Roads",
];
const PG_AMENITIES = [
  "Wi-Fi", "AC", "Meals", "Laundry", "Housekeeping", "Power Backup", "CCTV", "Gym", "TV",
  "Fridge", "Hot Water", "Parking", "Wardrobe", "Attached Bathroom", "Study Table",
];

export const FACING = ["East", "West", "North", "South", "North-East", "North-West", "South-East", "South-West"];
export const FURNISHING = ["Fully furnished", "Semi-furnished", "Unfurnished"];

// ---------- Building blocks ----------
const f = (x: Field) => x;

const location = (cat: Category): Field[] => [
  f({ key: "city", label: "City", ask: "Which **city** is it in?", type: "text", section: "location", placeholder: "e.g. Bengaluru" }),
  f({ key: "locality", label: "Locality", ask: "And the **locality / area**?", type: "text", section: "location", placeholder: "e.g. Whitefield" }),
  f({
    key: cat.kind === "project" ? "address" : "society",
    label: cat.kind === "project" ? "Site address" : cat.kind === "plot" ? "Layout / project name" : "Society / building name",
    ask: cat.kind === "project"
      ? "What's the **site address** (or a nearby landmark)?"
      : cat.kind === "plot" ? "Is it part of a **layout or project**? Tell me its name, or say *skip*."
      : "What's the **society or building name**? Say *skip* if it's standalone.",
    type: "text", section: "location", optional: cat.kind !== "project",
  }),
  f({ key: "landmark", label: "Nearby landmark", ask: "Any **nearby landmark** buyers will recognise? (metro station, school, mall…) — or *skip*.", type: "text", section: "location", optional: true }),
];

const pricingSale: Field[] = [
  f({ key: "price", label: "Expected price", ask: "What's the **expected price**? You can write it like *85 lakh* or *1.2 cr*.", type: "price", section: "pricing" }),
  f({ key: "negotiable", label: "Price negotiable", ask: "Is the price **negotiable**?", type: "yesno", section: "pricing" }),
];

const pricingRent: Field[] = [
  f({ key: "rent", label: "Monthly rent", ask: "What's the **monthly rent**? (e.g. *35k*)", type: "price", section: "pricing" }),
  f({ key: "deposit", label: "Security deposit", ask: "How much is the **security deposit**? (e.g. *2 lakh* or *3 months*)", type: "text", section: "pricing" }),
  f({ key: "maintenanceIncluded", label: "Maintenance", ask: "Is **maintenance included** in the rent?", type: "choice", options: ["Included in rent", "Extra"], section: "pricing" }),
  f({ key: "maintenance", label: "Maintenance (monthly)", ask: "How much is the **monthly maintenance**?", type: "price", section: "pricing", when: (d) => d.maintenanceIncluded === "Extra" }),
  f({ key: "availableFrom", label: "Available from", ask: "From **when is it available**? (a date, or *immediately*)", type: "date", section: "pricing" }),
];

const amenities = (list: string[]): Field =>
  f({ key: "amenities", label: "Amenities", ask: "Pick the **amenities** it has (tap all that apply, then *Done*). You can also type your own.", type: "multi", options: list, allowCustom: true, section: "amenities", optional: true });

const media: Field[] = [
  f({ key: "photos", label: "Photos", ask: "Now the fun part 📸 — **upload photos**. Living room, bedrooms, kitchen, balcony, view, exterior… The first photo becomes the cover.", type: "media", mediaKind: "photo", section: "media" }),
  f({ key: "videos", label: "Videos", ask: "Got a **walkthrough video**? Upload it here (or *skip*).", type: "media", mediaKind: "video", section: "media", optional: true }),
  f({ key: "floorplans", label: "Floor plans", ask: "Any **floor plan / layout images**? (or *skip*)", type: "media", mediaKind: "floorplan", section: "media", optional: true }),
  f({ key: "documents", label: "Documents", ask: "Attach **documents** buyers usually ask for — brochure, sale deed, approvals, OC/CC, tax receipts, price sheet (PDFs or images). Or *skip*.", type: "media", mediaKind: "doc", section: "media", optional: true }),
];

const story: Field[] = [
  f({ key: "description", label: "Description", ask: "I've drafted a **description** from everything you told me. Keep it, or type your own version.", type: "longtext", section: "story" }),
  f({ key: "publicNotes", label: "Things to know", ask: "Any **notes for buyers** — e.g. *loan approved by SBI, HDFC*, *registration charges extra*, *visit on weekends*? (or *skip*)", type: "longtext", section: "story", optional: true }),
  f({ key: "privateNotes", label: "Private notes (only you see these)", ask: "Finally, any **private notes** just for you — owner's number, keys, commission? These are **never** shown on the public page. (or *skip*)", type: "longtext", section: "story", optional: true }),
];

const contact: Field[] = [
  f({ key: "contactName", label: "Contact name", ask: "Whose **name** should buyers contact?", type: "text", section: "contact" }),
  f({ key: "contactPhone", label: "Phone / WhatsApp", ask: "Their **phone / WhatsApp number**?", type: "phone", section: "contact" }),
  f({ key: "contactEmail", label: "Email", ask: "**Email** for enquiries? (or *skip*)", type: "email", section: "contact", optional: true }),
  f({ key: "contactCompany", label: "Agency / company", ask: "Agency or company name? (or *skip*)", type: "text", section: "contact", optional: true }),
  f({ key: "contactRera", label: "Agent RERA no.", ask: "Your **agent RERA registration number**, if you have one (or *skip*).", type: "text", section: "contact", optional: true }),
];

// ---------- Flows ----------
function residential(cat: Category): Field[] {
  const isHouse = cat.id.startsWith("house");
  const isSale = cat.deal === "sale";
  return [
    f({ key: "propertyType", label: "Property type", ask: "What **type** of property is it?", type: "choice", section: "basics",
        options: isHouse ? ["Independent House", "Villa", "Row House", "Bungalow", "Farm House"] : ["Apartment", "Studio", "Penthouse", "Builder Floor", "Service Apartment"] }),
    f({ key: "bhk", label: "Configuration", ask: "How many **bedrooms (BHK)**?", type: "choice", section: "basics", options: ["1 RK", "1 BHK", "2 BHK", "3 BHK", "4 BHK", "5+ BHK"] }),
    ...location(cat),
    f({ key: "builtUpArea", label: isHouse ? "Built-up area" : "Super built-up area", ask: `What's the **${isHouse ? "built-up" : "super built-up"} area**? (e.g. *1450 sqft*)`, type: "area", section: "details" }),
    f({ key: "carpetArea", label: "Carpet area", ask: "And the **carpet area**? (or *skip*)", type: "area", section: "details", optional: true }),
    ...(isHouse ? [f({ key: "plotArea", label: "Plot area", ask: "What's the **plot / land area**? (e.g. *30x40* or *1200 sqft*)", type: "area", section: "details", optional: true })] : []),
    f({ key: "bathrooms", label: "Bathrooms", ask: "Number of **bathrooms**?", type: "choice", options: ["1", "2", "3", "4", "5+"], section: "details" }),
    f({ key: "balconies", label: "Balconies", ask: "How many **balconies**?", type: "choice", options: ["0", "1", "2", "3", "4+"], section: "details", optional: true }),
    isHouse
      ? f({ key: "floors", label: "Total floors", ask: "How many **floors** does the house have?", type: "choice", options: ["G", "G+1", "G+2", "G+3", "G+4 or more"], section: "details" })
      : f({ key: "floor", label: "Floor", ask: "Which **floor** is it on, out of how many? (e.g. *7 of 14*)", type: "floor", section: "details" }),
    f({ key: "facing", label: "Facing", ask: "Which **direction** does it face?", type: "choice", options: FACING, section: "details", optional: true }),
    f({ key: "furnishing", label: "Furnishing", ask: "**Furnishing** status?", type: "choice", options: FURNISHING, section: "details" }),
    f({ key: "furnishingItems", label: "Furnishing includes", ask: "What's included? (wardrobes, ACs, modular kitchen, beds…) — type them, comma-separated.", type: "multi",
        options: ["Wardrobes", "Modular Kitchen", "ACs", "Beds", "Sofa", "Dining Table", "Fridge", "Washing Machine", "TV", "Geyser", "Lights & Fans", "Curtains", "Chimney", "Water Purifier"],
        allowCustom: true, section: "details", optional: true, when: (d) => d.furnishing !== "Unfurnished" }),
    f({ key: "parking", label: "Parking", ask: "**Parking**?", type: "choice", options: ["None", "1 Covered", "2 Covered", "1 Open", "Covered + Open"], section: "details" }),
    ...(isSale
      ? [
          f({ key: "status", label: "Possession status", ask: "Is it **ready to move** or under construction?", type: "choice", options: ["Ready to move", "Under construction"], section: "details" }),
          f({ key: "age", label: "Property age", ask: "How **old** is the property?", type: "choice", options: ["New / < 1 year", "1-5 years", "5-10 years", "10+ years"], section: "details", when: (d) => d.status !== "Under construction" }),
          f({ key: "possessionDate", label: "Possession by", ask: "Expected **possession date**?", type: "date", section: "details", when: (d) => d.status === "Under construction" }),
          f({ key: "ownership", label: "Ownership", ask: "**Ownership** type?", type: "choice", options: ["Freehold", "Leasehold", "Co-operative Society", "Power of Attorney"], section: "details", optional: true }),
          f({ key: "reraId", label: "Project RERA no.", ask: "Project **RERA number**? (or *skip*)", type: "text", section: "details", optional: true }),
          ...pricingSale,
          f({ key: "maintenance", label: "Maintenance (monthly)", ask: "**Monthly maintenance** charges? (or *skip*)", type: "price", section: "pricing", optional: true }),
        ]
      : [
          f({ key: "tenants", label: "Preferred tenants", ask: "Who are the **preferred tenants**?", type: "multi", options: ["Family", "Bachelors (Male)", "Bachelors (Female)", "Company lease", "Anyone"], section: "details" }),
          f({ key: "pets", label: "Pets allowed", ask: "Are **pets allowed**?", type: "yesno", section: "details", optional: true }),
          f({ key: "food", label: "Food preference", ask: "Any **food preference** for tenants?", type: "choice", options: ["No restriction", "Vegetarian only"], section: "details", optional: true }),
          ...pricingRent,
        ]),
    amenities(RES_AMENITIES),
    ...media, ...story, ...contact,
  ];
}

function plot(cat: Category): Field[] {
  return [
    f({ key: "propertyType", label: "Plot type", ask: "What **kind of plot** is it?", type: "choice", options: ["Residential Plot", "Commercial Plot", "Agricultural / Farm Land", "Industrial Land"], section: "basics" }),
    ...location(cat),
    f({ key: "plotArea", label: "Plot area", ask: "What's the **plot area**? (e.g. *1200 sqft*, *30x40*, *2 acres*, *10 guntha*)", type: "area", section: "details" }),
    f({ key: "dimensions", label: "Dimensions", ask: "**Dimensions** (length × breadth)? e.g. *30 x 40 ft* (or *skip*)", type: "text", section: "details", optional: true }),
    f({ key: "facing", label: "Facing", ask: "Which **direction** does the plot face?", type: "choice", options: FACING, section: "details", optional: true }),
    f({ key: "roadWidth", label: "Road width", ask: "**Width of the road** in front? (e.g. *30 ft*)", type: "text", section: "details", optional: true }),
    f({ key: "corner", label: "Corner plot", ask: "Is it a **corner plot**?", type: "yesno", section: "details", optional: true }),
    f({ key: "boundary", label: "Boundary wall", ask: "Is there a **boundary wall**?", type: "yesno", section: "details", optional: true }),
    f({ key: "approval", label: "Approvals", ask: "Which **approvals** does it have? (tap all that apply)", type: "multi", options: ["RERA", "DTCP", "BDA", "BMRDA", "HMDA", "CMDA", "MUDA", "Panchayat", "A Khata", "B Khata", "E Khata", "Clear Title", "NA Converted"], allowCustom: true, section: "details", optional: true }),
    f({ key: "reraId", label: "RERA no.", ask: "**RERA number**, if any? (or *skip*)", type: "text", section: "details", optional: true }),
    f({ key: "ownership", label: "Ownership", ask: "**Ownership** type?", type: "choice", options: ["Freehold", "Leasehold", "Power of Attorney"], section: "details", optional: true }),
    ...pricingSale,
    amenities(PLOT_AMENITIES),
    ...media, ...story, ...contact,
  ];
}

function commercial(cat: Category): Field[] {
  const isSale = cat.deal === "sale";
  return [
    f({ key: "propertyType", label: "Space type", ask: "What **type of commercial space**?", type: "choice", options: ["Office Space", "Co-working", "Shop", "Showroom", "Warehouse / Godown", "Industrial Shed", "Restaurant / Cafe Space", "Commercial Building"], section: "basics" }),
    ...location(cat),
    f({ key: "builtUpArea", label: "Built-up area", ask: "What's the **built-up area**? (e.g. *2500 sqft*)", type: "area", section: "details" }),
    f({ key: "carpetArea", label: "Carpet area", ask: "**Carpet area**? (or *skip*)", type: "area", section: "details", optional: true }),
    f({ key: "floor", label: "Floor", ask: "Which **floor**, out of how many? (e.g. *ground of 4*)", type: "floor", section: "details" }),
    f({ key: "furnishing", label: "Furnishing", ask: "Is it **furnished**?", type: "choice", options: ["Fully furnished / Plug & play", "Semi-furnished / Warm shell", "Bare shell"], section: "details" }),
    f({ key: "cabins", label: "Cabins / seats", ask: "How many **cabins or seats**? (or *skip*)", type: "text", section: "details", optional: true, when: (d) => /office|co-working/i.test(String(d.propertyType)) }),
    f({ key: "washrooms", label: "Washrooms", ask: "**Washrooms**?", type: "choice", options: ["None", "Shared", "1 Private", "2+ Private"], section: "details" }),
    f({ key: "parking", label: "Parking", ask: "**Parking** available?", type: "choice", options: ["None", "Public", "Reserved (1-2)", "Reserved (3+)"], section: "details" }),
    f({ key: "frontage", label: "Frontage", ask: "**Frontage** width? (or *skip*)", type: "text", section: "details", optional: true, when: (d) => /shop|showroom|restaurant/i.test(String(d.propertyType)) }),
    f({ key: "suitableFor", label: "Suitable for", ask: "What **businesses** is it ideal for? (e.g. *bank, clinic, IT office*) — or *skip*.", type: "text", section: "details", optional: true }),
    ...(isSale
      ? [
          f({ key: "status", label: "Possession status", ask: "**Ready to move** or under construction?", type: "choice", options: ["Ready to move", "Under construction"], section: "details" }),
          f({ key: "preLeased", label: "Pre-leased", ask: "Is it **pre-leased** (already has a tenant)?", type: "yesno", section: "details", optional: true }),
          f({ key: "currentRent", label: "Current rent", ask: "What's the **current monthly rent** it earns?", type: "price", section: "pricing", when: (d) => d.preLeased === "Yes" }),
          ...pricingSale,
        ]
      : [
          ...pricingRent,
          f({ key: "lockIn", label: "Lock-in period", ask: "**Lock-in period**? (e.g. *3 years*) — or *skip*.", type: "text", section: "pricing", optional: true }),
          f({ key: "escalation", label: "Yearly escalation", ask: "Yearly **rent escalation**? (e.g. *5%*) — or *skip*.", type: "text", section: "pricing", optional: true }),
        ]),
    amenities(COM_AMENITIES),
    ...media, ...story, ...contact,
  ];
}

function pg(cat: Category): Field[] {
  return [
    f({ key: "pgName", label: "PG name", ask: "What's the **name of the PG / co-living**?", type: "text", section: "basics" }),
    f({ key: "gender", label: "For", ask: "Who is it **for**?", type: "choice", options: ["Boys", "Girls", "Co-living (Anyone)"], section: "basics" }),
    ...location(cat),
    f({ key: "sharing", label: "Room types", ask: "Which **room types** do you offer?", type: "multi", options: ["Single", "Double sharing", "Triple sharing", "Four sharing"], section: "details" }),
    f({ key: "rent", label: "Starting rent", ask: "**Starting rent** per bed / month? (e.g. *9k*)", type: "price", section: "pricing" }),
    f({ key: "priceList", label: "Price by room type", ask: "Share **prices for each room type**, e.g. *Single 15k, Double 10k, Triple 8k* (or *skip*).", type: "text", section: "pricing", optional: true }),
    f({ key: "deposit", label: "Security deposit", ask: "**Security deposit**? (e.g. *1 month*)", type: "text", section: "pricing" }),
    f({ key: "meals", label: "Meals", ask: "Are **meals** included?", type: "choice", options: ["3 meals / day", "Breakfast & dinner", "Breakfast only", "No meals"], section: "details" }),
    f({ key: "rules", label: "House rules", ask: "Any **house rules**? (gate closing time, visitors, smoking…) — or *skip*.", type: "longtext", section: "details", optional: true }),
    f({ key: "availableFrom", label: "Available from", ask: "Beds **available from** when?", type: "date", section: "pricing" }),
    amenities(PG_AMENITIES),
    ...media, ...story, ...contact,
  ];
}

function project(cat: Category): Field[] {
  return [
    f({ key: "projectName", label: "Project name", ask: "What's the **project name**?", type: "text", section: "basics" }),
    f({ key: "developer", label: "Developer", ask: "And the **developer / builder** name?", type: "text", section: "basics" }),
    f({ key: "propertyType", label: "Project type", ask: "What **type of project** is it?", type: "choice", options: ["Apartments", "Villas", "Plotted Development", "Row Houses", "Commercial", "Mixed Use"], section: "basics" }),
    ...location(cat),
    f({ key: "configurations", label: "Configurations", ask: "Which **configurations** are available?", type: "multi", options: ["1 BHK", "2 BHK", "2.5 BHK", "3 BHK", "3.5 BHK", "4 BHK", "5 BHK", "Penthouse", "Plots", "Shops", "Offices"], allowCustom: true, section: "details" }),
    f({ key: "sizeRange", label: "Size range", ask: "What's the **size range**? (e.g. *1150 – 2400 sqft*)", type: "text", section: "details" }),
    f({ key: "priceFrom", label: "Starting price", ask: "**Starting price**? (e.g. *75 lakh*)", type: "price", section: "pricing" }),
    f({ key: "priceTo", label: "Price up to", ask: "And the **top price**? (or *skip*)", type: "price", section: "pricing", optional: true }),
    f({ key: "pricePerSqft", label: "Rate per sqft", ask: "**Rate per sqft**? (or *skip*)", type: "price", section: "pricing", optional: true }),
    f({ key: "paymentPlan", label: "Payment plan / offers", ask: "Any **payment plan or launch offer**? (e.g. *20:80*, *no GST*, *free car parking*) — or *skip*.", type: "longtext", section: "pricing", optional: true }),
    f({ key: "status", label: "Status", ask: "Project **status**?", type: "choice", options: ["New Launch", "Under Construction", "Ready to Move"], section: "details" }),
    f({ key: "possessionDate", label: "Possession", ask: "**Possession** by? (e.g. *Dec 2027*)", type: "date", section: "details", when: (d) => d.status !== "Ready to Move" }),
    f({ key: "reraId", label: "RERA no.", ask: "Project **RERA number**?", type: "text", section: "details" }),
    f({ key: "landArea", label: "Land area", ask: "Total **land area**? (e.g. *5 acres*) — or *skip*.", type: "area", section: "details", optional: true }),
    f({ key: "towers", label: "Towers / floors", ask: "**Towers and floors**? (e.g. *4 towers, G+22*) — or *skip*.", type: "text", section: "details", optional: true }),
    f({ key: "units", label: "Total units", ask: "**Total units**? (or *skip*)", type: "number", section: "details", optional: true }),
    f({ key: "openSpace", label: "Open space", ask: "**Open space** percentage? (or *skip*)", type: "text", section: "details", optional: true }),
    f({ key: "banks", label: "Approved by banks", ask: "Which **banks have approved loans**? (or *skip*)", type: "multi", options: ["SBI", "HDFC", "ICICI", "Axis", "Kotak", "LIC HFL", "Bank of Baroda", "PNB Housing"], allowCustom: true, section: "details", optional: true }),
    amenities([...RES_AMENITIES, "Amphitheatre", "Co-working Lounge", "Multipurpose Hall", "Senior Citizen Zone", "Sports Courts"]),
    ...media, ...story, ...contact,
  ];
}

export function fieldsFor(categoryId: string | undefined): Field[] {
  const cat = categoryById(categoryId);
  if (!cat) return [];
  switch (cat.kind) {
    case "residential": return residential(cat);
    case "plot": return plot(cat);
    case "commercial": return commercial(cat);
    case "pg": return pg(cat);
    case "project": return project(cat);
  }
}

export function activeFields(categoryId: string | undefined, d: ListingData): Field[] {
  return fieldsFor(categoryId).filter((x) => !x.when || x.when(d));
}
