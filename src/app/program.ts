import type { Mitigation, Plan, Scenario } from './planner';

export const plan: Plan = {
  start: '2027-01-04',
  holidays: ['2027-01-26'],
  budget: 50000,
  committedDay: 24,
  activities: [
    { id: 'spec', label: 'Freeze bill of materials and acceptance criteria', owner: 'Engineering', days: 2, after: [] },
    { id: 'po', label: 'Confirm cooling lot and purchase order', owner: 'Procurement', days: 3, after: ['spec'] },
    { id: 'manifolds', label: 'Build and release cooling manifolds', owner: 'Supplier', days: 5, after: ['po'] },
    { id: 'freight', label: 'Move manifold lot to receiving', owner: 'Logistics', days: 2, after: ['manifolds'] },
    { id: 'inspection', label: 'Inspect lot and pressure-test sample', owner: 'Quality', days: 2, after: ['freight'] },
    { id: 'chassis', label: 'Receive chassis and power shelves', owner: 'Logistics', days: 7, after: ['spec'] },
    { id: 'build', label: 'Assemble rack batch', owner: 'Manufacturing', days: 4, after: ['inspection', 'chassis'] },
    { id: 'accept', label: 'Run system acceptance checks', owner: 'Quality', days: 2, after: ['build'] },
    { id: 'transfer', label: 'Transfer ready racks to site', owner: 'Logistics', days: 2, after: ['accept'] },
    { id: 'power', label: 'Commission row power at the destination', owner: 'Facilities', days: 21, after: [] },
    { id: 'install', label: 'Install racks and release allocated capacity', owner: 'Site operations', days: 2, after: ['transfer', 'power'] },
  ],
};

const quickFreight: Mitigation = {
  id: 'air', label: 'Expedite qualified inbound freight', owner: 'Logistics',
  cost: 18500, qualified: true, durations: { freight: 1 },
};
const buffer: Mitigation = {
  id: 'buffer', label: 'Release qualified regional buffer lot', owner: 'Procurement and Quality',
  cost: 36000, qualified: true, durations: { manifolds: 6, freight: 1 },
};
const substitute: Mitigation = {
  id: 'unknown-lot', label: 'Use an unqualified substitute lot', owner: 'Quality',
  cost: 9500, qualified: false, durations: { manifolds: 4, freight: 1 },
};
const commission: Mitigation = {
  id: 'commission', label: 'Resequence row power commissioning', owner: 'Facilities',
  cost: 24000, qualified: true, durations: { power: 21 },
};
const facilityFreight: Mitigation = {
  ...quickFreight, label: 'Expedite racks from the factory', durations: { transfer: 1 },
};
const both: Mitigation = {
  id: 'both', label: 'Release buffer lot and resequence commissioning', owner: 'Program team',
  cost: buffer.cost + commission.cost, qualified: true,
  durations: { ...buffer.durations, ...commission.durations },
};

export const scenarios: readonly Scenario[] = [
  { id: 'baseline', label: 'Baseline', cause: 'Supplier allocation and site readiness are confirmed.', owner: 'Program team', durations: {}, mitigations: [] },
  { id: 'supplier', label: 'Supplier delay', cause: 'Manifold release slips five working days. A qualified regional lot is available.', owner: 'Procurement', durations: { manifolds: 10 }, mitigations: [quickFreight, buffer, substitute] },
  { id: 'facility', label: 'Site power delay', cause: 'Row power commissioning needs four additional working days.', owner: 'Facilities', durations: { power: 25 }, mitigations: [facilityFreight, commission] },
  { id: 'combined', label: 'Both dependencies slip', cause: 'Manifold release and site power both move. Full recovery costs more than the delegated limit.', owner: 'Program team', durations: { manifolds: 10, power: 25 }, mitigations: [buffer, commission, both, substitute] },
];

export const decisionBy = '2027-01-13';
