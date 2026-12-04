/**
 * Household carbon footprint factors, India-specific where the source data allows.
 * Every factor is kg CO2e per unit named on its category; the calculator multiplies
 * the entered quantity by it. Sources: CEA grid emission factor (0.71 kg CO2e/kWh),
 * UK DEFRA/BEIS activity factors, and published garment and device embodied-carbon
 * studies. Estimates only, not a life-cycle assessment.
 */
export const CATEGORIES = [
  {
    id: 'transport',
    label: 'Transport',
    icon: 'car',
    blurb: 'Fuel and electricity burned moving people, per passenger-kilometre.',
    modeLabel: 'Select transport mode',
    qtyLabel: 'Distance travelled (km)',
    unit: 'km',
    unitPlural: 'km',
    step: 1,
    placeholder: 'Enter distance in kilometres',
    modes: [
      { id: 'car', label: 'Car (petrol or diesel)', factor: 0.18, hint: 'Average Indian passenger car, one occupant.' },
      { id: 'bike', label: 'Two-wheeler (petrol)', factor: 0.045, hint: '100–125 cc motorcycle, one rider.' },
      { id: 'auto', label: 'Auto-rickshaw (CNG)', factor: 0.085, hint: 'Shared or reserved, one passenger.' },
      { id: 'bus', label: 'City bus', factor: 0.06, hint: 'Per passenger-km at average city occupancy.' },
      { id: 'metro', label: 'Metro or suburban train', factor: 0.02, hint: 'Pune, Delhi and Mumbai metro systems.' },
      { id: 'ev', label: 'Electric car', factor: 0.1, hint: 'Charged on the Indian grid, 0.71 kg CO₂e/kWh.' },
      { id: 'flight', label: 'Domestic flight', factor: 0.13, hint: 'Economy class, per passenger-km.' },
    ],
  },
  {
    id: 'clothing',
    label: 'Clothing',
    icon: 'shirt',
    blurb: 'Fibre growing, spinning, dyeing and shipping, per garment.',
    modeLabel: 'Select garment',
    qtyLabel: 'Number of items',
    unit: 'item',
    unitPlural: 'items',
    step: 1,
    placeholder: 'Enter number of items',
    modes: [
      { id: 'tshirt', label: 'Cotton t-shirt', factor: 6, hint: '180 g cotton jersey, including dyeing.' },
      { id: 'shirt', label: 'Cotton shirt', factor: 8, hint: 'Formal or casual, long sleeve.' },
      { id: 'kurta', label: 'Cotton kurta', factor: 7, hint: 'About 2 m of cotton fabric.' },
      { id: 'jeans', label: 'Denim jeans', factor: 25, hint: 'About 1 kg of denim, wet processing included.' },
      { id: 'saree', label: 'Cotton saree', factor: 9, hint: 'Six yards of cotton, handloom or mill.' },
      { id: 'jacket', label: 'Synthetic jacket', factor: 22, hint: 'Padded polyester, oil-derived fibre.' },
      { id: 'shoes', label: 'Shoes (one pair)', factor: 14, hint: 'Leather or synthetic upper and rubber sole.' },
    ],
  },
  {
    id: 'food',
    label: 'Food',
    icon: 'food',
    blurb: 'Farm to plate, including feed, fertiliser, transport and cooking.',
    modeLabel: 'Select meal type',
    qtyLabel: 'Number of servings',
    unit: 'serving',
    unitPlural: 'servings',
    step: 1,
    placeholder: 'Enter number of servings',
    modes: [
      { id: 'veg', label: 'Vegetarian thali', factor: 1, hint: 'Dal, rice or roti and vegetables.' },
      { id: 'dairy', label: 'Paneer or curd meal', factor: 2, hint: 'Dairy-heavy vegetarian plate.' },
      { id: 'chicken', label: 'Chicken meal', factor: 3, hint: 'About 150 g of poultry.' },
      { id: 'fish', label: 'Fish meal', factor: 2.2, hint: 'About 150 g of fish.' },
      { id: 'mutton', label: 'Mutton or beef meal', factor: 6, hint: 'Ruminant meat, highest of the plates.' },
      { id: 'packaged', label: 'Packaged snack or ready meal', factor: 0.6, hint: 'One portion, packaging included.' },
    ],
  },
  {
    id: 'electronics',
    label: 'Electronics',
    icon: 'device',
    blurb: 'Mining, manufacture and shipping of the device, before you plug it in.',
    modeLabel: 'Select device',
    qtyLabel: 'Number of units',
    unit: 'unit',
    unitPlural: 'units',
    step: 1,
    placeholder: 'Enter number of units',
    modes: [
      { id: 'phone', label: 'Smartphone', factor: 55, hint: 'Manufacture plus the first two years of use.' },
      { id: 'laptop', label: 'Laptop', factor: 300, hint: '14-inch class, four years of use.' },
      { id: 'tv', label: 'LED television, 43 inch', factor: 350, hint: 'Panel manufacture dominates the total.' },
      { id: 'fridge', label: 'Refrigerator, 250 litre', factor: 480, hint: 'Ten years of use on the Indian grid.' },
      { id: 'ac', label: 'Air conditioner, 1.5 tonne', factor: 900, hint: 'Split unit, ten years of use.' },
      { id: 'washer', label: 'Washing machine', factor: 400, hint: 'Front load, ten years of use.' },
    ],
  },
  {
    id: 'streaming',
    label: 'Streaming',
    icon: 'streaming',
    blurb: 'Data centres, networks and screens, per hour of watching or listening.',
    modeLabel: 'Select activity',
    qtyLabel: 'Hours',
    unit: 'hour',
    unitPlural: 'hours',
    step: 1,
    placeholder: 'Enter hours',
    modes: [
      { id: 'sd', label: 'Video, standard definition (phone)', factor: 0.036, hint: 'About 0.15 kWh per hour.' },
      { id: 'hd', label: 'Video, high definition (TV)', factor: 0.072, hint: 'About 0.4 kWh per hour, screen included.' },
      { id: 'uhd', label: 'Video, 4K', factor: 0.3, hint: 'Higher bitrate and a larger screen.' },
      { id: 'music', label: 'Audio streaming', factor: 0.01, hint: 'Music or podcast on a phone.' },
      { id: 'call', label: 'HD video call', factor: 0.15, hint: 'One-to-one call, both screens counted.' },
    ],
  },
  {
    id: 'beverages',
    label: 'Beverages',
    icon: 'cup',
    blurb: 'Milk, heating, packaging and cold chain, per serving.',
    modeLabel: 'Select beverage',
    qtyLabel: 'Number of servings',
    unit: 'serving',
    unitPlural: 'servings',
    step: 1,
    placeholder: 'Enter number of servings',
    modes: [
      { id: 'tea', label: 'Cup of milk tea (150 ml)', factor: 0.05, hint: 'Milk and boiling water.' },
      { id: 'coffee', label: 'Cup of milk coffee (150 ml)', factor: 0.08, hint: 'Milk, coffee and heating.' },
      { id: 'bottled', label: 'Bottled water (1 litre)', factor: 0.16, hint: 'PET bottle, filling and transport.' },
      { id: 'soft', label: 'Soft drink (330 ml can)', factor: 0.17, hint: 'Aluminium can and cold chain.' },
      { id: 'juice', label: 'Packaged juice (200 ml)', factor: 0.09, hint: 'Tetra pack, fruit and transport.' },
      { id: 'beer', label: 'Beer (330 ml bottle)', factor: 0.3, hint: 'Brewing, glass bottle and cold chain.' },
    ],
  },
];

/** A mature tree absorbs roughly this much CO2 a year. */
export const KG_CO2_PER_TREE_YEAR = 21;
/** India's per-person emissions, about 1.9 t a year, spread over 365 days. */
export const KG_CO2_PER_PERSON_DAY = 5.2;
/** Reference car for equivalences, matches the transport factor above. */
export const KG_CO2_PER_CAR_KM = 0.18;

export function getCategory(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
}

export function getMode(category, modeId) {
  return category.modes.find((m) => m.id === modeId) || category.modes[0];
}

/** Readable factor: grams for small numbers, kilograms for large ones. */
export function factorLabel(mode, unit) {
  if (mode.factor < 1) return `${Math.round(mode.factor * 1000)} g CO₂e per ${unit}`;
  return `${mode.factor.toLocaleString(undefined, { maximumFractionDigits: 2 })} kg CO₂e per ${unit}`;
}

export function quantityLabel(category, qty) {
  const n = Number(qty);
  const word = n === 1 ? category.unit : category.unitPlural;
  return `${n.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${word}`;
}
