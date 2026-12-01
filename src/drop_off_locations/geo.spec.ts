import { haversineKm } from './geo';

describe('haversineKm', () => {
  it('is 0 for identical points', () => {
    expect(haversineKm(11.5564, 104.9282, 11.5564, 104.9282)).toBe(0);
  });

  it('matches a known distance (Phnom Penh to Siem Reap, about 233 km straight line)', () => {
    const d = haversineKm(11.5564, 104.9282, 13.3671, 103.8448);
    expect(d).toBeGreaterThan(225);
    expect(d).toBeLessThan(240);
  });

  it('measures 0.001 degrees of latitude as about 111 m', () => {
    const d = haversineKm(0, 0, 0.001, 0);
    expect(d).toBeCloseTo(0.111, 3);
  });
});
