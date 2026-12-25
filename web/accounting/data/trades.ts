// Unit prices in cents. Quantities describe actual packs, hours, visits or project milestones.
export type Product = [description: string, unitPrice: number, maxQty: number]
type Trade = {
  prefix: string
  buyers: string[]
  products: Product[]
  suppliers: [name: string, description: string, price: number][]
  cardMerchants: string[]
  depositSource: string
  service: string
  scale: number
}

const retail: Trade = {
  prefix: 'PT', scale: 1,
  buyers: ['Juniper Guides', 'Riverbend Camp', 'Austin Trail Club', 'Hill Country Guides', 'Barton Creek Canoe Club',
    'Pedernales Outfitters', 'Summit School', 'Downriver Adventures', 'Hilltop Lodge', 'Boathouse Outfitters',
    'Prairie Field School', 'Red Oak Camps', 'Longhorn Expeditions', 'North Fork Kayaks', 'Backcountry Society'],
  products: [['Ridgeline 18L daypack, moss', 9600, 14], ['Grove two-person tent', 28900, 6],
    ['Enamel camp mugs, carton of 12', 14400, 4], ['Cedar down quilt', 17500, 8],
    ['Cove 20L cooler', 11900, 8], ['Dry bags, case of 6', 14250, 6]],
  suppliers: [
    ['Canyon Supply Co.', 'Daypack lot, 12 units', 55200],
    ['Granite Peak Imports', 'Tent kits, pack of 4', 68400],
    ['North Loop Textiles', 'Ripstop nylon, 50 yd', 38750],
    ['Marfa Equipment Sales', 'Kitchen sets, carton of 12', 46200],
    ['Lone Star Cartons', 'Corrugated mailers, 500 ct', 22400],
    ['Hilltop Mills', 'Down quilts, lot of 6', 53100],
    ['Austin Gear Repair', 'Warranty repairs', 6825],
    ['Trail Forge Hardware', 'Pole sections, bundle', 14200],
    ['Red Rock Camp Goods', 'Coolers, pallet', 92500],
    ['Mesa Print House', 'Woven labels, 1,000 ct', 9700],
  ],
  cardMerchants: ['ATX OUTDOOR MARKET', 'TRAIL EXPO', 'PARCEL DEPOT', 'GEAR REPAIR CO'],
  depositSource: 'Store Payments', service: 'Online store orders',
}

const dental: Trade = {
  prefix: 'MD', scale: 1.25,
  buyers: ['Hillcrest Family Plan', 'Lighthouse Dental Network', 'Acorn Dental Benefits', 'Pioneer Health Group',
    'Valley Preferred Dental', 'Cedar Union Trust', 'Redwood Dental Partners', 'Grand Lake Administrators',
    'Clarity Health Services', 'Parkside Dental Group', 'Three Rivers Benefits', 'Metro Choice Dental',
    'Civic Employee Benefits', 'Allied Health Plans', 'Neighbors Dental Cooperative'],
  products: [['Preventive visit batch', 12200, 12], ['Chairside imaging services', 4600, 18],
    ['Custom crown cases', 79000, 3], ['Hygiene visits', 8950, 16],
    ['Dental sealant applications', 3890, 20], ['Night guard fittings', 23000, 5]],
  suppliers: [
    ['Aspen Ridge Dental Lab', 'Zirconia crowns', 18400],
    ['Chairside Supply', 'Bonding kits', 15750],
    ['Brightline Medical', 'Sterile gowns, case', 18200],
    ['North Valley Ceramics', 'Custom abutments', 28100],
    ['Blue Leaf Dental', 'Composite refill packs', 10950],
    ['Sterling Ortho Lab', 'Occlusal guards', 13500],
    ['Beacon Instruments', 'Scaler sets', 16700],
    ['Hygiene Warehouse', 'Preventive care kits, case', 12500],
    ['Clean Cycle Medical', 'Sharps collection', 8625],
    ['Clearview Imaging', 'Sensor service visit', 25300],
  ],
  cardMerchants: ['ORAL HEALTH SUPPLY', 'MEDICAL GAS DEPOT', 'DENTAL STUDY CLUB', 'CHAIRSIDE PARTS'],
  depositSource: 'CarePay Merchant Services', service: 'Patient payments at checkout',
}

const construction: Trade = {
  prefix: 'WC', scale: 3.2,
  buyers: ['Palisade Development', 'Millstone Apartments', 'Junction Property Group', 'Conifer Residential',
    'Bridgeview Townhomes', 'Sageway Retail', 'Upper Basin Properties', 'Keystone Business Park',
    'Ellis Street Lofts', 'Steel Creek Partners', 'Fifth Street Properties', 'Waterline Storage',
    'Market House Partners', 'Pecan Grove HOA', 'Castle Rock Hospitality'],
  products: [['Site preparation and grading', 285000, 3], ['Interior framing, labor phase', 425000, 2],
    ['Concrete placement, cubic yards', 18950, 35], ['Drywall installation, crew days', 93500, 6],
    ['Exterior trim, progress billing', 342500, 2], ['Tenant finish, approved change order', 122500, 5]],
  suppliers: [
    ['Cornerstone Concrete', 'Ready mix, truckload', 139500],
    ['Union Electric Works', 'Electrical rough-in, phase', 218000],
    ['Fremont Lumber Yard', 'Framing lumber, bundle', 89750],
    ['Range Equipment Rental', 'Excavator rental, week', 182000],
    ['Buckeye Windows', 'Double-pane window units', 53900],
    ['Stonewall Drywall', 'Installation crew, day', 92500],
    ['Prime Mechanical', 'HVAC commissioning', 114000],
    ['North End Steel', 'Rebar bundles', 84500],
    ['Civic Excavation', 'Site haul-off', 72800],
    ['Craft Finish Works', 'Door and trim package', 156000],
  ],
  cardMerchants: ['FRONTIER TOOL RENTAL', 'SITE SAFETY STORE', 'BUILDERS SUPPLY', 'WORK BOOT OUTLET'],
  depositSource: 'BuildPay ACH', service: 'Completed maintenance work orders',
}

const cafe: Trade = {
  prefix: 'HC', scale: 0.7,
  buyers: ['Bayside Hotel', 'North Pier Grocers', 'Lighthouse Events', 'Seagrass Market', 'Palmer House',
    'Blue Harbor Inn', 'Ferry Terminal Cafe', 'Crown Bakery', 'Waverly Workspace', 'Breakwater Books',
    'Marine Drive Deli', 'Lakeside Lodge', 'Sandstone Suites', 'Broadway Kitchens', 'Lantern Catering'],
  products: [['Harbor blend, 5 lb bag', 6475, 10], ['Cold brew concentrate, gallon', 3625, 12],
    ['Coffee service, 25 guests', 11850, 5], ['Single-origin espresso, 5 lb bag', 7850, 8],
    ['Decaf roast, 5 lb bag', 7065, 6], ['Boxed pastry assortment', 4250, 8]],
  suppliers: [
    ['Coastal Green Coffee', 'Washed arabica, 60 kg sack', 42900],
    ['Fresh Morning Dairy', 'Whole milk, crate', 5175],
    ['Copper Roasters', 'Decaf green beans, sack', 31800],
    ['Evergreen Packaging', 'Compostable cups, case', 7215],
    ['Dockside Baking', 'Butter croissants, tray', 7800],
    ['Alta Import Co.', 'Guatemalan coffee, sack', 39850],
    ['Oat House Foods', 'Barista oat milk, case', 3800],
    ['Roast Works Service', 'Espresso machine tune-up', 24900],
    ['Sweetwater Syrups', 'Vanilla syrup, case', 6925],
    ['Eco Roast Bags', 'Valve pouches, carton', 23750],
  ],
  cardMerchants: ['ROAST LAB', 'CUPPING ROOM', 'KITCHEN WHOLESALE', 'BREWER PARTS'],
  depositSource: 'Harbor POS', service: 'Coffee bar card receipts',
}

const consulting: Trade = {
  prefix: 'SC', scale: 1.55,
  buyers: ['Frontier Analytics', 'Greylock Logistics', 'Sierra Health Products', 'Trinity Digital', 'Bell Labs Studio',
    'Oakline Manufacturing', 'Crossbridge Networks', 'Oak Street Media', 'Cascade Market Research', 'Juniper Software',
    'River Street Partners', 'Nova Procurement', 'Ember Creative', 'Alta Commerce', 'Parkview Group'],
  products: [['Process mapping, hours', 18500, 14], ['Planning workshop', 120000, 3],
    ['Quarterly operations review', 235000, 1], ['Implementation support, hours', 16250, 12],
    ['Executive coaching session', 46500, 6], ['Market study, milestone', 272000, 1]],
  suppliers: [
    ['Bluebird Research', 'Analyst days', 64500],
    ['Atlas Data Library', 'Regional data subscription', 47500],
    ['Venture Facilitation', 'Workshop support', 62000],
    ['Springboard Editorial', 'Report editing', 19300],
    ['Northgate Recruiting', 'Interview panel', 32500],
    ['Lakeview Strategy', 'Subcontractor hours', 14750],
    ['Pinnacle Translation', 'Localization hours', 12000],
    ['Canvas Presentation Co.', 'Slide design package', 38000],
    ['Northstar Survey Group', 'Survey sample, 100 responses', 25200],
    ['Pivot Workspace', 'Client workshop room, day', 32400],
  ],
  cardMerchants: ['ANALYST PORTAL', 'PRESENTATION STUDIO', 'DIGITAL ARCHIVE', 'MEETING ROOM BOOKING'],
  depositSource: 'ClientPay', service: 'Online advisory sessions',
}

export function tradeFor(name: string) {
  if (name.startsWith('Pine')) return retail
  if (name.startsWith('Maple')) return dental
  if (name.startsWith('Westbrook')) return construction
  if (name.startsWith('Harbor')) return cafe
  if (name.startsWith('Summit')) return consulting
  throw new Error('Unknown client')
}
