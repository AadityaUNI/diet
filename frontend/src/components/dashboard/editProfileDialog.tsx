import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup
} from "@/components/ui/select"
import { Check, ChevronLeft, ChevronRight, CircleUserRound, Dumbbell, Loader2, SlidersHorizontal, Target, Beef, Wheat, CircleDot } from "lucide-react"
import TagField from "@/components/ui/tag-input"
import type { UserProfile } from "@/types/types"
import { ACTIVITY_LEVELS, MACRO_PRESETS } from "@/lib/predefined"
import { updateUserDetails } from "@/auth/UserService"
import { CALORIE_GOAL_OPTIONS } from "@/lib/calorieTarget"
import { CALORIE_FIELDS, MACRO_FIELDS, inferMacroPreset, macroTargetsFor, type MacroPresetChoice } from "@/lib/macroTargets"

interface EditProfileDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userData: UserProfile
  onSaved: (updated: UserProfile) => void
}

// Reusable comma-in / chip-out field for string[] properties


export function EditProfileDialog({
  open,
  onOpenChange,
  userData,
  onSaved,
}: EditProfileDialogProps) {
  const normalizeForm = (profile: UserProfile): UserProfile => ({
    ...profile,
    age: String(profile.age ?? ""),
    weight: String(profile.weight ?? ""),
    height: String(profile.height ?? ""),
    protein_target: String(profile.protein_target ?? ""),
    carbs_target: String(profile.carbs_target ?? ""),
    fat_target: String(profile.fat_target ?? ""),
    fibre_target: String(profile.fibre_target ?? ""),
    custom_maintainance: String(profile.custom_maintainance ?? ""),
  })

  const [form, setForm] = useState<UserProfile>(() => normalizeForm(userData))
  // preset the saved macros came from; "custom" means hand-entered and never auto-updated
  const [preset, setPreset] = useState<MacroPresetChoice>(() => inferMacroPreset(userData))
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Reset form whenever the dialog is (re)opened with fresh userData
  useEffect(() => {
    if (open) {
      const timeout = window.setTimeout(() => {
        setForm(normalizeForm(userData))
        setPreset(inferMacroPreset(userData))
        setStep(0)
        setError(null)
      }, 0)

      return () => window.clearTimeout(timeout)
    }
  }, [open, userData])

  const withPresetMacros = (profile: UserProfile, choice: MacroPresetChoice): UserProfile => {
    if (choice === "custom") return profile
    const targets = macroTargetsFor(profile, choice)
    return {
      ...profile,
      protein_target: String(targets.protein_target),
      carbs_target: String(targets.carbs_target),
      fat_target: String(targets.fat_target),
      fibre_target: String(targets.fibre_target),
    }
  }

  const update = <K extends keyof UserProfile>(key: K, value: UserProfile[K]) => {
    // typing a macro by hand switches to custom so later goal changes don't overwrite it
    if (MACRO_FIELDS.has(key)) setPreset("custom")
    setForm((prev) => {
      const next = { ...prev, [key]: value }
      return CALORIE_FIELDS.has(key) && !MACRO_FIELDS.has(key) ? withPresetMacros(next, preset) : next
    })
  }

  const presetItems = [
    ...MACRO_PRESETS.map(({ value, label }) => ({ value, label })),
    { value: "custom", label: "Custom" },
  ]

  const handleSave = async () => {
    setSaving(true)
    setError(null)
    try {
      const {id} = form
      await updateUserDetails(id as string, form)
      onSaved(form)
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save profile.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle
            className="text-lg font-bold"
            style={{ fontFamily: "Outfit, sans-serif", letterSpacing: "-0.02em" }}
          >
            Edit Profile <span className="text-primary">/ {step + 1} of 5</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-foreground/60">
            Update your details to keep your meal plans accurate.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 py-2 sm:grid-cols-[150px_1fr]">
          <div className="grid h-fit grid-cols-5 gap-2 sm:grid-cols-1 sm:gap-1">
            {([
              ["Basics", CircleUserRound],
              ["Body", Dumbbell],
              ["Goal", Target],
              ["Macros", SlidersHorizontal],
              ["Preferences", SlidersHorizontal],
            ] as const).map(([label, Icon], index) => (
              <button
                key={label}
                type="button"
                onClick={() => setStep(index)}
                aria-label={label}
                className={`flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-center text-xs transition-colors sm:flex-row sm:gap-2 sm:px-2 sm:text-left ${step === index ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-muted"}`}
              >
                <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-[10px] ${step === index ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                  {step > index ? <Check size={12} /> : <Icon size={13} />}
                </span>
                <span className="text-[10px] leading-none sm:text-xs sm:leading-normal">{label}</span>
              </button>
            ))}
          </div>

          <div className="min-h-70">
          {step === 0 && <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label className="text-xs text-foreground/70">Name</Label>
            <Input
              value={form.name ?? ""}
              onChange={(e) => update("name", e.target.value)}
              className="h-9 text-sm"
              required
            />
          </div>

          <div className="grid gap-1.5">
            <Label className="text-xs text-foreground/70">Region</Label>
            <Select name="region" value={form.region ?? ""} onValueChange={(v) => update("region", v as string)} required>
            <SelectTrigger className="w-45">
              <SelectValue placeholder="Region" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="IN">India</SelectItem>
                <SelectItem value="AU">Australia</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          </div>
          </div>}

          {step === 2 && <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label className="text-xs text-foreground/70">Fitness Goal</Label>
            <Select name="goals" items={CALORIE_GOAL_OPTIONS} value={form.fitness_goals ?? ""} onValueChange={(v) => update("fitness_goals", v as string)} required>
              <SelectTrigger className="w-45">
                <SelectValue placeholder="Goal"/>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {CALORIE_GOAL_OPTIONS.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>{label}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

           
          </div>
          </div>}

          {step === 3 && <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label className="text-xs text-foreground/70">Macro Preset</Label>
              <Select 
                name="macro_preset" 
                items={presetItems}
                value={preset}
                onValueChange={(v) => {
                  const choice = (v ?? "custom") as MacroPresetChoice
                  setPreset(choice)
                  setForm((prev) => withPresetMacros(prev, choice))
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select preset"/>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {MACRO_PRESETS.map(({ value, label, description }) => (
                      <SelectItem key={value} value={value}>
                        <div className="flex flex-col">
                          <span>{label}</span>
                          <span className="text-xs text-muted-foreground">{description}</span>
                        </div>
                      </SelectItem>
                    ))}
                    <SelectItem value="custom">
                      <div className="flex flex-col">
                        <span>Custom</span>
                        <span className="text-xs text-muted-foreground">Your own numbers, kept as entered</span>
                      </div>
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {preset === "custom"
                  ? "Custom macros stay as you set them when your goal changes."
                  : "These update automatically when you change your goal or body details."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs text-foreground/70 flex items-center gap-1">
                  <Beef size={12} /> Protein (g)
                </Label>
                <Input
                  type="number"
                  value={form.protein_target ?? ""}
                  onChange={(e) => update("protein_target", e.target.value)}
                  className="h-9 text-sm"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs text-foreground/70 flex items-center gap-1">
                  <Wheat size={12} /> Carbs (g)
                </Label>
                <Input
                  type="number"
                  value={form.carbs_target ?? ""}
                  onChange={(e) => update("carbs_target", e.target.value)}
                  className="h-9 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs text-foreground/70 flex items-center gap-1">
                  <CircleDot size={12} /> Fat (g)
                </Label>
                <Input
                  type="number"
                  value={form.fat_target ?? ""}
                  onChange={(e) => update("fat_target", e.target.value)}
                  className="h-9 text-sm"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="edit-fibre-target" className="text-xs text-foreground/70 flex items-center gap-1">
                  <CircleDot size={12} /> Fiber (g)
                </Label>
                <Input
                  id="edit-fibre-target"
                  type="number"
                  value={form.fibre_target ?? ""}
                  onChange={(e) => update("fibre_target", e.target.value)}
                  className="h-9 text-sm"
                />
              </div>
            </div>
          </div>}

          {step === 1 && <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label className="text-xs text-foreground/70">Weight (kg)</Label>
              <Input
                type="number"
                min="0"
                step="any"
                value={form.weight ?? ""}
                onChange={(e) => update("weight", e.target.value)}
                className="h-9 text-sm"
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs text-foreground/70">Height (cm)</Label>
              <Input
                type="number"
                min="0"
                step="any"
                value={form.height ?? ""}
                onChange={(e) => update("height", e.target.value)}
                className="h-9 text-sm"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label className="text-xs text-foreground/70">Sex</Label>
              <Select
                value={form.sex ?? ""}
                onValueChange={(v) => update("sex", v as string)}
                required
              >
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Male">Male</SelectItem>
                  <SelectItem value="Female">Female</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label className="text-xs text-foreground/70">Activity Level</Label>
              <Select
                items={ACTIVITY_LEVELS}
                value={form.activity_level ?? ""}
                onValueChange={(v) => update("activity_level", v as string)}
                required
              >
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  {ACTIVITY_LEVELS.map((level) => (
                    <SelectItem key={level.value} value={level.value}>
                      {level.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label className="text-xs text-foreground/70">Maintenance Calories (optional)</Label>
              <Input
                type="number"
                min="1000"
                max="6000"
                placeholder="Leave blank to estimate from activity"
                value={form.custom_maintainance ?? ""}
                onChange={(e) => update("custom_maintainance", e.target.value)}
                className="h-9 text-sm"
              />
            </div>
          </div>
          </div>}

          {step === 4 && <div className="grid gap-4">
          <TagField
            label="Dietary Restrictions"
            values={form.dietary_restrictions ?? []}
            onChange={(v) => update("dietary_restrictions", v)}
            placeholder="e.g. vegetarian, halal"
          />

          <TagField
            label="Health Conditions"
            values={form.health_conditions ?? []}
            onChange={(v) => update("health_conditions", v)}
            placeholder="e.g. diabetes, hypertension"
          />

          <TagField
            label="Required Food Items"
            values={form.required_food_items ?? []}
            onChange={(v) => update("required_food_items", v)}
            placeholder="e.g. paneer, lentils"
          />
          </div>}

          {error && (
            <p className="text-xs text-destructive">{error}</p>
          )}
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          {step > 0 && <Button variant="outline" size="sm" onClick={() => setStep(step - 1)} disabled={saving} className="gap-1.5"><ChevronLeft size={14} /> Back</Button>}
          {step < 4 ? (
            <Button size="sm" onClick={() => setStep(step + 1)} disabled={saving} className="gap-1.5">Next <ChevronRight size={14} /></Button>
          ) : (
            <Button size="sm" onClick={handleSave} disabled={saving} className="gap-1.5">
              {saving && <Loader2 size={13} className="animate-spin" />}
              Save Changes
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}