export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      FoodItems: {
        Row: {
          added_by: string | null
          calories: number
          carbs: number
          created_at: string
          cup_serving: number | null
          fat: number
          fibre: number
          id: number
          name: string
          protein: number
          region: string
          whole_serving: number | null
        }
        Insert: {
          added_by?: string | null
          calories: number
          carbs: number
          created_at?: string
          cup_serving?: number | null
          fat: number
          fibre: number
          id?: number
          name: string
          protein: number
          region?: string
          whole_serving?: number | null
        }
        Update: {
          added_by?: string | null
          calories?: number
          carbs?: number
          created_at?: string
          cup_serving?: number | null
          fat?: number
          fibre?: number
          id?: number
          name?: string
          protein?: number
          region?: string
          whole_serving?: number | null
        }
        Relationships: []
      }
      MealItems: {
        Row: {
          amount: number
          foodID: number
          mealID: number
        }
        Insert: {
          amount: number
          foodID: number
          mealID: number
        }
        Update: {
          amount?: number
          foodID?: number
          mealID?: number
        }
        Relationships: [
          {
            foreignKeyName: "mealItems_foodID_fkey"
            columns: ["foodID"]
            isOneToOne: false
            referencedRelation: "FoodItems"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mealItems_mealID_fkey"
            columns: ["mealID"]
            isOneToOne: false
            referencedRelation: "Meals"
            referencedColumns: ["id"]
          },
        ]
      }
      MealPlans: {
        Row: {
          id: number
          name: string
          total_calories: number
          total_carbs: number
          total_fats: number
          total_fibre: number
          total_protein: number
          userID: string
        }
        Insert: {
          id?: number
          name: string
          total_calories: number
          total_carbs: number
          total_fats: number
          total_fibre: number
          total_protein: number
          userID: string
        }
        Update: {
          id?: number
          name?: string
          total_calories?: number
          total_carbs?: number
          total_fats?: number
          total_fibre?: number
          total_protein?: number
          userID?: string
        }
        Relationships: [
          {
            foreignKeyName: "MealPlans_userID_fkey"
            columns: ["userID"]
            isOneToOne: false
            referencedRelation: "UserProfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      Meals: {
        Row: {
          id: number
          meal_completed: boolean
          name: string
          planID: number
          temp_meal: boolean
          total_calories: number
          total_carbs: number
          total_fats: number
          total_fibre: number
          total_protein: number
        }
        Insert: {
          id?: number
          meal_completed?: boolean
          name: string
          planID?: number
          temp_meal?: boolean
          total_calories: number
          total_carbs: number
          total_fats: number
          total_fibre: number
          total_protein: number
        }
        Update: {
          id?: number
          meal_completed?: boolean
          name?: string
          planID?: number
          temp_meal?: boolean
          total_calories?: number
          total_carbs?: number
          total_fats?: number
          total_fibre?: number
          total_protein?: number
        }
        Relationships: [
          {
            foreignKeyName: "Meals_planID_fkey"
            columns: ["planID"]
            isOneToOne: false
            referencedRelation: "MealPlans"
            referencedColumns: ["id"]
          },
        ]
      }
      RecommendedPlans: {
        Row: {
          constraint_snapshot: Json | null
          created_at: string
          id: number
          name: string
          plan_data: Json
          userID: string
        }
        Insert: {
          constraint_snapshot?: Json | null
          created_at?: string
          id?: number
          name: string
          plan_data: Json
          userID: string
        }
        Update: {
          constraint_snapshot?: Json | null
          created_at?: string
          id?: number
          name?: string
          plan_data?: Json
          userID?: string
        }
        Relationships: [
          {
            foreignKeyName: "RecommendedPlan_userID_fkey"
            columns: ["userID"]
            isOneToOne: false
            referencedRelation: "UserProfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      UserProfiles: {
        Row: {
          active_meal_plan_id: number | null
          active_weekly_plan_id: number | null
          activity_level: string
          age: number
          carbs_target: number
          custom_maintainance: number | null
          dietary_restrictions: string[]
          fat_target: number
          fibre_target: number
          fitness_goals: string
          health_conditions: string[]
          height: number
          id: string
          name: string
          protein_target: number
          region: string
          required_food_items: string[]
          sex: string
          weight: number
        }
        Insert: {
          active_meal_plan_id?: number | null
          active_weekly_plan_id?: number | null
          activity_level: string
          age: number
          carbs_target?: number
          custom_maintainance?: number | null
          dietary_restrictions?: string[]
          fat_target?: number
          fibre_target?: number
          fitness_goals: string
          health_conditions?: string[]
          height: number
          id: string
          name: string
          protein_target?: number
          region: string
          required_food_items?: string[]
          sex: string
          weight: number
        }
        Update: {
          active_meal_plan_id?: number | null
          active_weekly_plan_id?: number | null
          activity_level?: string
          age?: number
          carbs_target?: number
          custom_maintainance?: number | null
          dietary_restrictions?: string[]
          fat_target?: number
          fibre_target?: number
          fitness_goals?: string
          health_conditions?: string[]
          height?: number
          id?: string
          name?: string
          protein_target?: number
          region?: string
          required_food_items?: string[]
          sex?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "UserProfiles_active_meal_plan_id_fkey"
            columns: ["active_meal_plan_id"]
            isOneToOne: false
            referencedRelation: "MealPlans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "UserProfiles_active_weekly_plan_id_fkey"
            columns: ["active_weekly_plan_id"]
            isOneToOne: false
            referencedRelation: "WeeklyPlans"
            referencedColumns: ["id"]
          },
        ]
      }
      WeeklyPlanDays: {
        Row: {
          day_of_week: number
          planID: number | null
          weekID: number
        }
        Insert: {
          day_of_week: number
          planID?: number | null
          weekID: number
        }
        Update: {
          day_of_week?: number
          planID?: number | null
          weekID?: number
        }
        Relationships: [
          {
            foreignKeyName: "WeeklyPlanDays_planID_fkey"
            columns: ["planID"]
            isOneToOne: false
            referencedRelation: "MealPlans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "WeeklyPlanDays_weekID_fkey"
            columns: ["weekID"]
            isOneToOne: false
            referencedRelation: "WeeklyPlans"
            referencedColumns: ["id"]
          },
        ]
      }
      WeeklyPlans: {
        Row: {
          created_at: string
          id: number
          name: string
          userID: string
        }
        Insert: {
          created_at?: string
          id?: never
          name: string
          userID: string
        }
        Update: {
          created_at?: string
          id?: never
          name?: string
          userID?: string
        }
        Relationships: [
          {
            foreignKeyName: "WeeklyPlans_userID_fkey"
            columns: ["userID"]
            isOneToOne: false
            referencedRelation: "UserProfiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
