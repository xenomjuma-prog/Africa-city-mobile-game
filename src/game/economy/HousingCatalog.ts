import type { HousingPropertyDef, HousingState, InteriorId } from '../types';

export const HOUSING_CATALOG: HousingPropertyDef[] = [
  {
    id: 'home_station_bedsitter',
    interiorId: 'juma_bedsitter',
    name: 'Kariokor Quiet Bedsitter',
    neighborhood: 'South Kilimani · Block W1',
    districtId: 'residential',
    monthlyRentKsh: 1200,
    sizeSqm: 24,
    tierLabel: 'Starter Room',
    description:
      'A neat ground-floor bedsitter on the edge of Kilimani with a sturdy lock, timber study desk, gas stove corner, and peaceful courtyard access just a short walk from Central Grand Station.',
    inspectionSummary:
      'Fresh cream walls, reliable solar-backed lighting, single wooden bed with clean bedding, compact cooking bench, wardrobe cabinet, and an easy ground-level doorway.',
    amenities: [
      'Furnished single bed & study desk',
      'Compact gas stove & tea corner',
      'Wardrobe & secure storage drawer',
      'Interactive ambient lighting',
    ],
    tradeoffs: [
      'Compact 24 m² floor plan without a separate lounge',
      'Shared outer courtyard entrance',
    ],
    accentColor: '#34d399',
    doorPos: { x: -32, z: 85.8 },
    spawnInside: { x: 800, z: 3.8 },
  },
  {
    id: 'home_kilimani_studio',
    interiorId: 'juma_studio',
    name: 'Kilimani Courtyard Studio',
    neighborhood: 'East Kilimani · Block E1',
    districtId: 'residential',
    monthlyRentKsh: 2100,
    sizeSqm: 38,
    tierLabel: 'Studio Flat',
    description:
      'A bright, airy studio flat beside the jacaranda boulevard featuring a comfortable queen bed, two-seat dining table, kitchen counter, and a quiet corner to organize your father’s historical papers.',
    inspectionSummary:
      'Generous natural light, tiled stone floor with woven rug, queen bed, kitchenette with fridge & kettle, wooden bistro table for two, and potted indoor greenery.',
    amenities: [
      'Queen bed & woven highland rug',
      'Kitchenette counter, fridge & sink',
      'Two-chair dining & study table',
      'Private balcony-view window & wardrobe',
    ],
    tradeoffs: [
      'Leaves KSh 400 pocket cash from your arrival savings',
      'Open-plan studio without a separate bedroom door',
    ],
    accentColor: '#38bdf8',
    doorPos: { x: 94, z: 85.8 },
    spawnInside: { x: 900, z: 4.8 },
  },
  {
    id: 'home_kilimani_terrace',
    interiorId: 'kilimani_apartment',
    name: 'Kilimani Terrace · Suite 4B',
    neighborhood: 'Kilimani Heights',
    districtId: 'residential',
    monthlyRentKsh: 3800,
    sizeSqm: 68,
    tierLabel: '1-Bedroom Flat',
    description:
      'Contemporary diagonal-balcony one-bedroom apartment with full L-shaped lounge, dining terrace, enclosed kitchen, private bedroom suite, and skyline views over Kilimani.',
    inspectionSummary:
      'Full 1-bedroom residential unit: marble foyer, open kitchen with breakfast bar, sofa lounge overlooking the balcony, separate bedroom, and en-suite bathroom.',
    amenities: [
      'Separate living room & bedroom',
      'Full kitchen, dining table & balcony',
      'Executive wardrobe & study workspace',
    ],
    tradeoffs: [
      'Requires higher savings than your initial arrival budget',
    ],
    accentColor: '#a78bfa',
    doorPos: { x: 26, z: 85.8 },
    spawnInside: { x: 400, z: 5.6 },
  },
  {
    id: 'home_westlands_loft',
    interiorId: 'juma_executive_loft',
    name: 'Acacia Executive Loft',
    neighborhood: 'East Kilimani · Corporate Fringe',
    districtId: 'residential',
    monthlyRentKsh: 6800,
    sizeSqm: 96,
    tierLabel: 'Executive Loft',
    description:
      'High-ceiling corporate residence favored by Mji Mkuu developers and transit directors, featuring warm walnut cabinetry, private dining suite, and executive desk.',
    inspectionSummary:
      'Spacious executive suite with king-sized master bed, private study bar, lounge seating, and multi-mode warm architectural lighting.',
    amenities: [
      'Executive walnut lounge & study',
      'Luxury bedroom suite & kitchenette',
      'Prestigious address near business hubs',
    ],
    tradeoffs: [
      'Premium monthly rent beyond starter cash reserves',
    ],
    accentColor: '#f59e0b',
    doorPos: { x: 86.2, z: 34.0 },
    spawnInside: { x: 1000, z: 5.2 },
  },
];

export function getHousingById(id: string | null | undefined): HousingPropertyDef | undefined {
  if (!id) return undefined;
  return HOUSING_CATALOG.find((h) => h.id === id);
}

export function getHousingByInteriorId(interiorId: InteriorId): HousingPropertyDef | undefined {
  return HOUSING_CATALOG.find((h) => h.interiorId === interiorId);
}

export interface RentPropertyResult {
  ok: boolean;
  reason: 'ok' | 'already_rented' | 'insufficient_funds' | 'not_found';
  property?: HousingPropertyDef;
  currencyAfter: number;
  housingAfter: HousingState;
  chargedAmount: number;
}

/**
 * Pure, atomic rental evaluator enforcing:
 * - property existence
 * - strict affordability (currency >= monthlyRentKsh unless already paid)
 * - single one-time deduction (never charges twice for an already-paid home)
 */
export function attemptRentProperty(
  propertyId: string,
  currentCurrency: number,
  currentHousing: HousingState
): RentPropertyResult {
  const prop = getHousingById(propertyId);
  if (!prop) {
    return {
      ok: false,
      reason: 'not_found',
      currencyAfter: currentCurrency,
      housingAfter: currentHousing,
      chargedAmount: 0,
    };
  }

  const alreadyPaid = currentHousing.paidHomeIds.includes(prop.id);
  if (alreadyPaid && currentHousing.rentedHomeId === prop.id) {
    return {
      ok: false,
      reason: 'already_rented',
      property: prop,
      currencyAfter: currentCurrency,
      housingAfter: currentHousing,
      chargedAmount: 0,
    };
  }

  if (!alreadyPaid && currentCurrency < prop.monthlyRentKsh) {
    return {
      ok: false,
      reason: 'insufficient_funds',
      property: prop,
      currencyAfter: currentCurrency,
      housingAfter: currentHousing,
      chargedAmount: 0,
    };
  }

  const charge = alreadyPaid ? 0 : prop.monthlyRentKsh;
  const nextPaid = alreadyPaid ? [...currentHousing.paidHomeIds] : [...currentHousing.paidHomeIds, prop.id];

  return {
    ok: true,
    reason: 'ok',
    property: prop,
    currencyAfter: currentCurrency - charge,
    housingAfter: {
      ...currentHousing,
      rentedHomeId: prop.id,
      paidHomeIds: nextPaid,
      rentPaidAt: currentHousing.rentPaidAt ?? Date.now(),
    },
    chargedAmount: charge,
  };
}
