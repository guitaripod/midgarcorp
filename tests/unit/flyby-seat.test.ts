import { describe, it, expect } from 'vitest';
import { FLYBY_FALLBACK_LINK, designationFromPath, flybyAppLink } from '../../src/lib/flyby-seat';

describe('flyby guest seat', () => {
  it('reads the percent-encoded designation a shared link carries', () => {
    expect(designationFromPath('/solar-beam/flyby/2026%20XT4')).toBe('2026 XT4');
    expect(designationFromPath('/solar-beam/flyby/99942')).toBe('99942');
    expect(designationFromPath('/solar-beam/flyby/2008%20TC3/')).toBe('2008 TC3');
    expect(designationFromPath('/solar-beam/flyby/99942%20Apophis')).toBe('99942 Apophis');
    expect(designationFromPath('/solar-beam/flyby/367943-Duende')).toBe('367943-Duende');
  });

  it('folds stray spaces the way a person would read the name', () => {
    expect(designationFromPath('/solar-beam/flyby/%202026%20%20XT4%20')).toBe('2026 XT4');
  });

  it('names nothing for the bare page or anything outside the seat', () => {
    expect(designationFromPath('/solar-beam/flyby/')).toBeNull();
    expect(designationFromPath('/solar-beam/flyby')).toBeNull();
    expect(designationFromPath('/solar-beam/tv/')).toBeNull();
    expect(designationFromPath('/solar-beam/flyby/%20%20')).toBeNull();
    expect(designationFromPath('/solar-beam/flyby/---')).toBeNull();
  });

  it('refuses names a seat must never show', () => {
    expect(designationFromPath('/solar-beam/flyby/%3Cscript%3E')).toBeNull();
    expect(designationFromPath('/solar-beam/flyby/1P%2FHalley')).toBeNull();
    expect(designationFromPath('/solar-beam/flyby/a/b')).toBeNull();
    expect(designationFromPath('/solar-beam/flyby/index.html')).toBeNull();
    expect(designationFromPath('/solar-beam/flyby/%E0%A4%A')).toBeNull();
    expect(designationFromPath('/solar-beam/flyby/%C5%A0teins')).toBeNull();
    expect(designationFromPath('/solar-beam/flyby/2026%0AXT4')).toBeNull();
    expect(designationFromPath(`/solar-beam/flyby/${'A'.repeat(24)}`)).toBe('A'.repeat(24));
    expect(designationFromPath(`/solar-beam/flyby/${'A'.repeat(25)}`)).toBeNull();
  });

  it('opens that Flyby in the app, or the Asteroids tab when the link names none', () => {
    expect(flybyAppLink('2026 XT4')).toBe('solarbeam://flyby/2026%20XT4');
    expect(flybyAppLink('99942')).toBe('solarbeam://flyby/99942');
    expect(flybyAppLink(null)).toBe(FLYBY_FALLBACK_LINK);
    expect(FLYBY_FALLBACK_LINK).toBe('solarbeam://asteroids');
  });
});
