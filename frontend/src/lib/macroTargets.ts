import { MACRO_PRESETS, type MacroPreset } from "@/lib/predefined"
import { calculateCalorieTarget } from "@/lib/calorieTarget"
import type { UserProfile } from "@/types/types"

export type MacroPresetChoice = MacroPreset | "custom"

type CalorieFields = Pick<UserProfile, "age" | "weight" | "height" | "sex" | "activity_level" | "fitness_goals" | "custom_maintainance">
type MacroFields = Pick<UserProfile, "weight" | "protein_target" | "carbs_target" | "fat_target" | "fibre_target">

// Profile fields that change the calorie target (and so preset-derived macros)
export const CALORIE_FIELDS = new Set<keyof UserProfile>([
  "age", "weight", "height", "sex", "activity_level", "fitness_goals", "custom_maintainance",
])

export const MACRO_FIELDS = new Set<keyof UserProfile>([
  "protein_target", "carbs_target", "fat_target", "fibre_target",
])

const KG_TO_LBS = 2.20462

/** Rounded macro targets for a preset at the profile's current calorie target. */
export function macroTargetsFor(profile: CalorieFields, preset: MacroPreset) {
  const config = MACRO_PRESETS.find((item) => item.value === preset) ?? MACRO_PRESETS[0]
  const targets = config.getTargets(calculateCalorieTarget(profile), Number(profile.weight) * KG_TO_LBS)
  return {
    protein_target: Math.round(targets.protein),
    carbs_target: Math.round(targets.carbs),
    fat_target: Math.round(targets.fat),
    fibre_target: Math.round(targets.fibre),
  }
}

// Fat share of calories and protein per lb for each preset (see MACRO_PRESETS)
const PRESET_SIGNATURES: Array<{ value: MacroPreset; fatShare: number; proteinPerLb: number }> = [
  { value: "balanced", fatShare: 0.25, proteinPerLb: 0.8 },
  { value: "maintain", fatShare: 0.3, proteinPerLb: 0.8 },
  { value: "keto", fatShare: 0.7, proteinPerLb: 1 },
]

/**
 * Works out which preset produced the saved macros. It only looks at ratios
 * (fat share of the macros' own calories, protein per lb), so it still matches
 * after the calorie target has drifted, e.g. the goal changed. Anything that
 * doesn't match a preset is treated as user-entered ("custom").
 */
export function inferMacroPreset(profile: MacroFields): MacroPresetChoice {
  const protein = Number(profile.protein_target)
  const carbs = Number(profile.carbs_target)
  const fat = Number(profile.fat_target)
  const weightLbs = Number(profile.weight) * KG_TO_LBS
  const calories = protein * 4 + carbs * 4 + fat * 9

  if (!(calories > 0) || !(weightLbs > 0)) return "custom"

  const fatShare = (fat * 9) / calories
  const match = PRESET_SIGNATURES.find((signature) =>
    Math.abs(fatShare - signature.fatShare) <= 0.03 &&
    Math.abs(protein - signature.proteinPerLb * weightLbs) <= 3,
  )
  return match?.value ?? "custom"
}
