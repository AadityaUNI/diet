import { describe, it, expect } from 'vitest';
import { inferMacroPreset, macroTargetsFor } from '@/lib/macroTargets';

const base = {
  age: 25, weight: 75, height: 178, sex: 'Male', activity_level: 'moderate',
  fitness_goals: 'light_bulk', custom_maintainance: null,
};

describe('macroTargets', () => {
  it('recognises each preset from its own output', () => {
    for (const preset of ['balanced', 'maintain', 'keto'] as const) {
      expect(inferMacroPreset({ weight: base.weight, ...macroTargetsFor(base, preset) })).toBe(preset);
    }
  });

  it('still recognises the preset after the goal (and calories) changed', () => {
    const lightBulk = macroTargetsFor(base, 'balanced');
    // macros saved for a light bulk, profile now set to heavy bulk
    expect(inferMacroPreset({ weight: base.weight, ...lightBulk })).toBe('balanced');
  });

  it('treats hand-entered macros as custom', () => {
    expect(inferMacroPreset({ weight: 75, protein_target: 180, carbs_target: 250, fat_target: 50, fibre_target: 30 })).toBe('custom');
    expect(inferMacroPreset({ weight: 75, protein_target: '', carbs_target: '', fat_target: '', fibre_target: '' })).toBe('custom');
  });

  it('heavy bulk gives more carbs and fat than light bulk, same protein', () => {
    const light = macroTargetsFor(base, 'balanced');
    const heavy = macroTargetsFor({ ...base, fitness_goals: 'heavy_bulk' }, 'balanced');
    expect(heavy.protein_target).toBe(light.protein_target);
    expect(heavy.carbs_target).toBeGreaterThan(light.carbs_target);
    expect(heavy.fat_target).toBeGreaterThan(light.fat_target);
  });
});
