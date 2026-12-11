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
      capsule_contents: {
        Row: {
          capsule_id: string
          drawing: string | null
          lock_answer: string | null
          message: string | null
          photo: string | null
          prediction: string | null
          voice_ms: number | null
          voice_path: string | null
        }
        ComputedFields: never
        Insert: {
          capsule_id: string
          drawing?: string | null
          lock_answer?: string | null
          message?: string | null
          photo?: string | null
          prediction?: string | null
          voice_ms?: number | null
          voice_path?: string | null
        }
        Update: {
          capsule_id?: string
          drawing?: string | null
          lock_answer?: string | null
          message?: string | null
          photo?: string | null
          prediction?: string | null
          voice_ms?: number | null
          voice_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "capsule_contents_capsule_id_fkey"
            columns: ["capsule_id"]
            isOneToOne: true
            referencedRelation: "capsules"
            referencedColumns: ["id"]
          },
        ]
      }
      capsules: {
        Row: {
          corrupted_drop_spot: string | null
          edition_no: number | null
          gift_code: string | null
          handwritten: boolean
          has_voice: boolean
          hint: string
          id: string
          is_public: boolean
          kind: string
          lock_question: string | null
          open_at: string
          opened_at: string | null
          opened_distance_m: number | null
          opened_lat: number | null
          opened_lng: number | null
          place: string | null
          place_lat: number | null
          place_lng: number | null
          place_name: string | null
          public_capsule_drop_place: string | null
          public_capsule_returns: number
          public_capsule_spot: string | null
          rack_removed_at: string | null
          recipient: string | null
          route_done: number
          route_total: number
          sea: boolean | null
          sea_returns: number | null
          sealed_at: string
          seen_at: string | null
          sender: string
          shore: string | null
          verdict: boolean | null
          verdict_at: string | null
          vessel: string
        }
        ComputedFields: never
        Insert: {
          corrupted_drop_spot?: string | null
          edition_no?: number | null
          gift_code?: string | null
          handwritten?: boolean
          has_voice?: boolean
          hint?: string
          id?: string
          is_public?: boolean
          kind?: string
          lock_question?: string | null
          open_at: string
          opened_at?: string | null
          opened_distance_m?: number | null
          opened_lat?: number | null
          opened_lng?: number | null
          place?: string | null
          place_lat?: number | null
          place_lng?: number | null
          place_name?: string | null
          public_capsule_drop_place?: string | null
          public_capsule_returns?: number
          public_capsule_spot?: string | null
          rack_removed_at?: string | null
          recipient?: string | null
          route_done?: number
          route_total?: number
          sea?: never
          sea_returns?: never
          sealed_at?: string
          seen_at?: string | null
          sender: string
          shore?: never
          verdict?: boolean | null
          verdict_at?: string | null
          vessel: string
        }
        Update: {
          corrupted_drop_spot?: string | null
          edition_no?: number | null
          gift_code?: string | null
          handwritten?: boolean
          has_voice?: boolean
          hint?: string
          id?: string
          is_public?: boolean
          kind?: string
          lock_question?: string | null
          open_at?: string
          opened_at?: string | null
          opened_distance_m?: number | null
          opened_lat?: number | null
          opened_lng?: number | null
          place?: string | null
          place_lat?: number | null
          place_lng?: number | null
          place_name?: string | null
          public_capsule_drop_place?: string | null
          public_capsule_returns?: number
          public_capsule_spot?: string | null
          rack_removed_at?: string | null
          recipient?: string | null
          route_done?: number
          route_total?: number
          sea?: never
          sea_returns?: never
          sealed_at?: string
          seen_at?: string | null
          sender?: string
          shore?: never
          verdict?: boolean | null
          verdict_at?: string | null
          vessel?: string
        }
        Relationships: [
          {
            foreignKeyName: "capsules_corrupted_drop_spot_fkey"
            columns: ["corrupted_drop_spot"]
            isOneToOne: false
            referencedRelation: "corrupted_spots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capsules_place_fkey"
            columns: ["place"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capsules_recipient_fkey"
            columns: ["recipient"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capsules_sender_fkey"
            columns: ["sender"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capsules_shore_fkey"
            columns: ["public_capsule_spot"]
            isOneToOne: false
            referencedRelation: "public_capsule_spots"
            referencedColumns: ["id"]
          },
        ]
      }
      city_hunt_passport_stamps: {
        Row: {
          first_at: string
          hunt_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          first_at: string
          hunt_id: string
          user_id: string
        }
        Update: {
          first_at?: string
          hunt_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hunt_passport_stamps_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hunt_passport_stamps_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      city_hunt_quest_progress: {
        Row: {
          checked_in_at: string | null
          finished_at: string | null
          hunt_id: string
          joined_at: string
          landmark_count: number
          located_run_at: string | null
          restore_count: number
          spin_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checked_in_at?: string | null
          finished_at?: string | null
          hunt_id: string
          joined_at?: string
          landmark_count?: number
          located_run_at?: string | null
          restore_count?: number
          spin_count?: number
          user_id: string
        }
        Update: {
          checked_in_at?: string | null
          finished_at?: string | null
          hunt_id?: string
          joined_at?: string
          landmark_count?: number
          located_run_at?: string | null
          restore_count?: number
          spin_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hunt_progress_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hunt_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      city_hunt_quests: {
        Row: {
          goal: number
          hunt_id: string
          ordinal: number
          quest_type: string
        }
        ComputedFields: never
        Insert: {
          goal: number
          hunt_id: string
          ordinal: number
          quest_type: string
        }
        Update: {
          goal?: number
          hunt_id?: string
          ordinal?: number
          quest_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "hunt_steps_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "hunts"
            referencedColumns: ["id"]
          },
        ]
      }
      city_hunt_runs: {
        Row: {
          day: string
          duration_s: number
          finished_at: string
          hunt_id: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          duration_s: number
          finished_at: string
          hunt_id: string
          started_at: string
          user_id: string
        }
        Update: {
          day?: string
          duration_s?: number
          finished_at?: string
          hunt_id?: string
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "city_hunt_runs_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "city_hunt_runs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      city_hunt_spin_credits: {
        Row: {
          hunt_id: string
          user_id: string
          waypost_id: string
        }
        ComputedFields: never
        Insert: {
          hunt_id: string
          user_id: string
          waypost_id: string
        }
        Update: {
          hunt_id?: string
          user_id?: string
          waypost_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hunt_spin_credits_hunt_id_user_id_fkey"
            columns: ["hunt_id", "user_id"]
            isOneToOne: false
            referencedRelation: "city_hunt_quest_progress"
            referencedColumns: ["hunt_id", "user_id"]
          },
          {
            foreignKeyName: "hunt_spin_credits_waypost_id_fkey"
            columns: ["waypost_id"]
            isOneToOne: false
            referencedRelation: "public_capsule_spots"
            referencedColumns: ["id"]
          },
        ]
      }
      city_puzzle_plays: {
        Row: {
          city: string
          done: boolean
          guesses: NonNullable<Json>
          play_date: string
          question_id: number
          reward: number | null
          user_id: string
          won: boolean
        }
        ComputedFields: never
        Insert: {
          city: string
          done?: boolean
          guesses?: NonNullable<Json>
          play_date: string
          question_id: number
          reward?: number | null
          user_id: string
          won?: boolean
        }
        Update: {
          city?: string
          done?: boolean
          guesses?: NonNullable<Json>
          play_date?: string
          question_id?: number
          reward?: number | null
          user_id?: string
          won?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "city_puzzle_plays_city_question_id_fkey"
            columns: ["city", "question_id"]
            isOneToOne: false
            referencedRelation: "city_puzzle_questions"
            referencedColumns: ["city", "id"]
          },
          {
            foreignKeyName: "city_puzzle_plays_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      city_puzzle_questions: {
        Row: {
          checked_on: string | null
          city: string
          currency: string
          fact_en: string | null
          fact_zh: string | null
          id: number
          local_price: number | null
          photo_credit: string | null
          photo_license: string | null
          photo_link: string | null
          photo_path: string | null
          published: boolean
          question_en: string
          question_zh: string
          seq: number
          source: string | null
          usd_rate: number | null
          venue_en: string | null
          venue_zh: string | null
          vessel: string | null
        }
        ComputedFields: never
        Insert: {
          checked_on?: string | null
          city: string
          currency: string
          fact_en?: string | null
          fact_zh?: string | null
          id?: never
          local_price?: number | null
          photo_credit?: string | null
          photo_license?: string | null
          photo_link?: string | null
          photo_path?: string | null
          published?: boolean
          question_en: string
          question_zh: string
          seq: number
          source?: string | null
          usd_rate?: number | null
          venue_en?: string | null
          venue_zh?: string | null
          vessel?: string | null
        }
        Update: {
          checked_on?: string | null
          city?: string
          currency?: string
          fact_en?: string | null
          fact_zh?: string | null
          id?: never
          local_price?: number | null
          photo_credit?: string | null
          photo_license?: string | null
          photo_link?: string | null
          photo_path?: string | null
          published?: boolean
          question_en?: string
          question_zh?: string
          seq?: number
          source?: string | null
          usd_rate?: number | null
          venue_en?: string | null
          venue_zh?: string | null
          vessel?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "city_puzzle_questions_vessel_fkey"
            columns: ["vessel"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      corrupted_catches: {
        Row: {
          attempts: number
          caught_at: string | null
          result: string
          spawn_id: string
          user_id: string
          vessel: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          caught_at?: string | null
          result?: string
          spawn_id: string
          user_id: string
          vessel: string
        }
        Update: {
          attempts?: number
          caught_at?: string | null
          result?: string
          spawn_id?: string
          user_id?: string
          vessel?: string
        }
        Relationships: [
          {
            foreignKeyName: "corrupted_catches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corrupted_catches_vessel_fkey"
            columns: ["vessel"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      corrupted_spots: {
        Row: {
          city: string
          first_spawn_wave: number | null
          habitat: string
          hidden_at: string | null
          id: string
          lat: number
          lng: number
          source_ref: string
          status: string
          timezone: string
        }
        ComputedFields: never
        Insert: {
          city: string
          first_spawn_wave?: number | null
          habitat: string
          hidden_at?: string | null
          id?: string
          lat: number
          lng: number
          source_ref: string
          status?: string
          timezone: string
        }
        Update: {
          city?: string
          first_spawn_wave?: number | null
          habitat?: string
          hidden_at?: string | null
          id?: string
          lat?: number
          lng?: number
          source_ref?: string
          status?: string
          timezone?: string
        }
        Relationships: []
      }
      friendships: {
        Row: {
          created_at: string
          friend_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          friend_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          friend_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "friendships_friend_id_fkey"
            columns: ["friend_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      hunts: {
        Row: {
          area_lat: number | null
          area_lng: number | null
          area_radius_m: number | null
          city_en: string | null
          city_zh: string | null
          cover: string | null
          description: string
          ends_at: string
          first_joined_at: string | null
          guide_lat: number | null
          guide_lng: number | null
          guide_mode: string
          hidden_at: string | null
          id: string
          join_code: string | null
          keeper_lat: number | null
          keeper_lng: number | null
          keeper_spot_en: string | null
          keeper_spot_zh: string | null
          kind: string
          landmark: string | null
          leaderboard_visible: boolean
          name_en: string
          name_zh: string
          owner: string | null
          pickup_radius_m: number | null
          repeat_xp: number
          reset_timezone: string | null
          reward_gold: number | null
          reward_xp: number | null
          route_mode: string
          starts_at: string
          status: string
          time_limit_min: number | null
        }
        ComputedFields: never
        Insert: {
          area_lat?: number | null
          area_lng?: number | null
          area_radius_m?: number | null
          city_en?: string | null
          city_zh?: string | null
          cover?: string | null
          description?: string
          ends_at: string
          first_joined_at?: string | null
          guide_lat?: number | null
          guide_lng?: number | null
          guide_mode?: string
          hidden_at?: string | null
          id: string
          join_code?: string | null
          keeper_lat?: number | null
          keeper_lng?: number | null
          keeper_spot_en?: string | null
          keeper_spot_zh?: string | null
          kind?: string
          landmark?: string | null
          leaderboard_visible?: boolean
          name_en: string
          name_zh: string
          owner?: string | null
          pickup_radius_m?: number | null
          repeat_xp?: number
          reset_timezone?: string | null
          reward_gold?: number | null
          reward_xp?: number | null
          route_mode?: string
          starts_at: string
          status?: string
          time_limit_min?: number | null
        }
        Update: {
          area_lat?: number | null
          area_lng?: number | null
          area_radius_m?: number | null
          city_en?: string | null
          city_zh?: string | null
          cover?: string | null
          description?: string
          ends_at?: string
          first_joined_at?: string | null
          guide_lat?: number | null
          guide_lng?: number | null
          guide_mode?: string
          hidden_at?: string | null
          id?: string
          join_code?: string | null
          keeper_lat?: number | null
          keeper_lng?: number | null
          keeper_spot_en?: string | null
          keeper_spot_zh?: string | null
          kind?: string
          landmark?: string | null
          leaderboard_visible?: boolean
          name_en?: string
          name_zh?: string
          owner?: string | null
          pickup_radius_m?: number | null
          repeat_xp?: number
          reset_timezone?: string | null
          reward_gold?: number | null
          reward_xp?: number | null
          route_mode?: string
          starts_at?: string
          status?: string
          time_limit_min?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hunts_landmark_fkey"
            columns: ["landmark"]
            isOneToOne: false
            referencedRelation: "public_capsule_spots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hunts_owner_fkey"
            columns: ["owner"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invites: {
        Row: {
          code: string
          created_at: string
          inviter: string
        }
        ComputedFields: never
        Insert: {
          code?: string
          created_at?: string
          inviter: string
        }
        Update: {
          code?: string
          created_at?: string
          inviter?: string
        }
        Relationships: [
          {
            foreignKeyName: "invites_inviter_fkey"
            columns: ["inviter"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      landmark_attempts: {
        Row: {
          cracks_left: number
          expires_at: string
          id: string
          max_health: number
          raid_cards: Json | null
          started_at: string
          user_id: string
          waypost_id: string
          won_at: string | null
        }
        ComputedFields: never
        Insert: {
          cracks_left: number
          expires_at: string
          id?: string
          max_health: number
          raid_cards?: Json | null
          started_at?: string
          user_id: string
          waypost_id: string
          won_at?: string | null
        }
        Update: {
          cracks_left?: number
          expires_at?: string
          id?: string
          max_health?: number
          raid_cards?: Json | null
          started_at?: string
          user_id?: string
          waypost_id?: string
          won_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "landmark_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "landmark_attempts_waypost_id_fkey"
            columns: ["waypost_id"]
            isOneToOne: false
            referencedRelation: "public_capsule_spots"
            referencedColumns: ["id"]
          },
        ]
      }
      owned_vessels: {
        Row: {
          acquired_at: string
          copies: number | null
          edition_no: number | null
          landmark_copies: number
          user_id: string
          vessel: string
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string
          copies?: number | null
          edition_no?: number | null
          landmark_copies?: number
          user_id: string
          vessel: string
        }
        Update: {
          acquired_at?: string
          copies?: number | null
          edition_no?: number | null
          landmark_copies?: number
          user_id?: string
          vessel?: string
        }
        Relationships: [
          {
            foreignKeyName: "owned_vessels_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "owned_vessels_vessel_fkey"
            columns: ["vessel"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      passport_stamps: {
        Row: {
          first_at: string
          how_earned: string
          place: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          first_at: string
          how_earned: string
          place: string
          user_id: string
        }
        Update: {
          first_at?: string
          how_earned?: string
          place?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "passport_stamps_place_fkey"
            columns: ["place"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "passport_stamps_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      places: {
        Row: {
          brand_vessel: string | null
          city_en: string
          city_zh: string
          id: string
          lat: number
          lng: number
          name_en: string
          name_zh: string
          radius_m: number
          sort: number
          why_en: string
          why_zh: string
        }
        ComputedFields: never
        Insert: {
          brand_vessel?: string | null
          city_en: string
          city_zh: string
          id: string
          lat: number
          lng: number
          name_en: string
          name_zh: string
          radius_m?: number
          sort?: number
          why_en?: string
          why_zh?: string
        }
        Update: {
          brand_vessel?: string | null
          city_en?: string
          city_zh?: string
          id?: string
          lat?: number
          lng?: number
          name_en?: string
          name_zh?: string
          radius_m?: number
          sort?: number
          why_en?: string
          why_zh?: string
        }
        Relationships: [
          {
            foreignKeyName: "places_brand_vessel_fkey"
            columns: ["brand_vessel"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
        ]
      }
      player_game: {
        Row: {
          gold_balls: number
          last_lat: number | null
          last_lng: number | null
          last_position_at: string | null
          user_id: string
          wax_balls: number
          xp: number
        }
        ComputedFields: never
        Insert: {
          gold_balls: number
          last_lat?: number | null
          last_lng?: number | null
          last_position_at?: string | null
          user_id: string
          wax_balls: number
          xp?: number
        }
        Update: {
          gold_balls?: number
          last_lat?: number | null
          last_lng?: number | null
          last_position_at?: string | null
          user_id?: string
          wax_balls?: number
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "player_game_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      private_hunt_members: {
        Row: {
          finished_at: string | null
          hunt_id: string
          joined_at: string
          points: number
          reward_collected_at: string | null
          started_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          finished_at?: string | null
          hunt_id: string
          joined_at?: string
          points?: number
          reward_collected_at?: string | null
          started_at?: string | null
          user_id: string
        }
        Update: {
          finished_at?: string | null
          hunt_id?: string
          joined_at?: string
          points?: number
          reward_collected_at?: string | null
          started_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hunt_members_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "hunts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hunt_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      private_hunt_quest_progress: {
        Row: {
          catch_count: number
          completed_at: string | null
          hunt_id: string
          quest_id: string
          tries: number
          user_id: string
          wait_until: string | null
        }
        ComputedFields: never
        Insert: {
          catch_count?: number
          completed_at?: string | null
          hunt_id: string
          quest_id: string
          tries?: number
          user_id: string
          wait_until?: string | null
        }
        Update: {
          catch_count?: number
          completed_at?: string | null
          hunt_id?: string
          quest_id?: string
          tries?: number
          user_id?: string
          wait_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hunt_completions_hunt_id_user_id_fkey"
            columns: ["hunt_id", "user_id"]
            isOneToOne: false
            referencedRelation: "private_hunt_members"
            referencedColumns: ["hunt_id", "user_id"]
          },
          {
            foreignKeyName: "hunt_completions_hunt_id_waypoint_id_fkey"
            columns: ["hunt_id", "quest_id"]
            isOneToOne: false
            referencedRelation: "private_hunt_quests"
            referencedColumns: ["hunt_id", "id"]
          },
        ]
      }
      private_hunt_quests: {
        Row: {
          arrive_check: string
          catch_count: number | null
          choices: Json | null
          description: string
          hunt_id: string
          id: string
          image: string
          location_lat: number | null
          location_lng: number | null
          name: string
          ordinal: number
          points: number
          puzzle_kind: string | null
          quest_type: string
          rule_id: string | null
        }
        ComputedFields: never
        Insert: {
          arrive_check?: string
          catch_count?: number | null
          choices?: Json | null
          description?: string
          hunt_id: string
          id?: string
          image?: string
          location_lat?: number | null
          location_lng?: number | null
          name: string
          ordinal: number
          points: number
          puzzle_kind?: string | null
          quest_type: string
          rule_id?: string | null
        }
        Update: {
          arrive_check?: string
          catch_count?: number | null
          choices?: Json | null
          description?: string
          hunt_id?: string
          id?: string
          image?: string
          location_lat?: number | null
          location_lng?: number | null
          name?: string
          ordinal?: number
          points?: number
          puzzle_kind?: string | null
          quest_type?: string
          rule_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hunt_waypoints_hunt_id_fkey"
            columns: ["hunt_id"]
            isOneToOne: false
            referencedRelation: "hunts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar: NonNullable<Json>
          can_create_hunts: boolean
          city: string | null
          created_at: string
          id: string
          name: string
          remind_nearby: boolean
          remind_open: boolean
        }
        ComputedFields: never
        Insert: {
          avatar?: NonNullable<Json>
          can_create_hunts?: boolean
          city?: string | null
          created_at?: string
          id: string
          name: string
          remind_nearby?: boolean
          remind_open?: boolean
        }
        Update: {
          avatar?: NonNullable<Json>
          can_create_hunts?: boolean
          city?: string | null
          created_at?: string
          id?: string
          name?: string
          remind_nearby?: boolean
          remind_open?: boolean
        }
        Relationships: []
      }
      public_capsule_pickups: {
        Row: {
          capsule_id: string
          finder: string
          picked_at: string
        }
        ComputedFields: never
        Insert: {
          capsule_id: string
          finder: string
          picked_at?: string
        }
        Update: {
          capsule_id?: string
          finder?: string
          picked_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sea_pickups_capsule_id_fkey"
            columns: ["capsule_id"]
            isOneToOne: false
            referencedRelation: "capsules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sea_pickups_finder_fkey"
            columns: ["finder"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      public_capsule_reports: {
        Row: {
          capsule_id: string
          reason: string
          reported_at: string
          reporter: string
        }
        ComputedFields: never
        Insert: {
          capsule_id: string
          reason: string
          reported_at?: string
          reporter: string
        }
        Update: {
          capsule_id?: string
          reason?: string
          reported_at?: string
          reporter?: string
        }
        Relationships: [
          {
            foreignKeyName: "sea_reports_capsule_id_fkey"
            columns: ["capsule_id"]
            isOneToOne: false
            referencedRelation: "capsules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sea_reports_reporter_fkey"
            columns: ["reporter"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      public_capsule_spots: {
        Row: {
          city_en: string
          city_zh: string
          fight_health: number | null
          fight_seconds: number | null
          game_enabled: boolean
          hidden_at: string | null
          id: string
          kind: string
          landmark_stamp: string | null
          landmark_vessel: string | null
          lat: number
          lng: number
          monument: Json | null
          name_en: string
          name_zh: string
          photo: string | null
          photo_credit: string | null
          place: string | null
          public_drop: boolean
          s2_cell17: string | null
          scene: string | null
          source_ref: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          city_en: string
          city_zh: string
          fight_health?: number | null
          fight_seconds?: number | null
          game_enabled?: boolean
          hidden_at?: string | null
          id?: string
          kind?: string
          landmark_stamp?: string | null
          landmark_vessel?: string | null
          lat: number
          lng: number
          monument?: Json | null
          name_en: string
          name_zh: string
          photo?: string | null
          photo_credit?: string | null
          place?: string | null
          public_drop?: boolean
          s2_cell17?: never
          scene?: string | null
          source_ref?: string | null
          status?: string
        }
        Update: {
          city_en?: string
          city_zh?: string
          fight_health?: number | null
          fight_seconds?: number | null
          game_enabled?: boolean
          hidden_at?: string | null
          id?: string
          kind?: string
          landmark_stamp?: string | null
          landmark_vessel?: string | null
          lat?: number
          lng?: number
          monument?: Json | null
          name_en?: string
          name_zh?: string
          photo?: string | null
          photo_credit?: string | null
          place?: string | null
          public_drop?: boolean
          s2_cell17?: never
          scene?: string | null
          source_ref?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_capsule_spots_landmark_vessel_fkey"
            columns: ["landmark_vessel"]
            isOneToOne: false
            referencedRelation: "vessels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sea_shores_place_fkey"
            columns: ["place"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["id"]
          },
        ]
      }
      vessels: {
        Row: {
          brand: string | null
          earned_only: boolean
          earned_place: string | null
          edition_total: number | null
          id: string
          pack_shop: boolean
          price_mop: number
          sort: number
          unlimited_copies: boolean
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          earned_only?: boolean
          earned_place?: string | null
          edition_total?: number | null
          id: string
          pack_shop?: boolean
          price_mop?: number
          sort?: number
          unlimited_copies?: boolean
        }
        Update: {
          brand?: string | null
          earned_only?: boolean
          earned_place?: string | null
          edition_total?: number | null
          id?: string
          pack_shop?: boolean
          price_mop?: number
          sort?: number
          unlimited_copies?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "vessels_earned_place_fkey"
            columns: ["earned_place"]
            isOneToOne: false
            referencedRelation: "places"
            referencedColumns: ["id"]
          },
        ]
      }
      waypost_spins: {
        Row: {
          gold_awarded: number
          id: string
          spun_at: string
          user_id: string
          wax_awarded: number
          waypost_id: string
        }
        ComputedFields: never
        Insert: {
          gold_awarded: number
          id?: string
          spun_at?: string
          user_id: string
          wax_awarded: number
          waypost_id: string
        }
        Update: {
          gold_awarded?: number
          id?: string
          spun_at?: string
          user_id?: string
          wax_awarded?: number
          waypost_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waypost_spins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waypost_spins_waypost_id_fkey"
            columns: ["waypost_id"]
            isOneToOne: false
            referencedRelation: "public_capsule_spots"
            referencedColumns: ["id"]
          },
        ]
      }
      xp_events: {
        Row: {
          amount: number
          awarded_at: string
          reference: string
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          awarded_at?: string
          reference: string
          source: string
          user_id: string
        }
        Update: {
          amount?: number
          awarded_at?: string
          reference?: string
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "xp_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invite: { Args: { p_code: string }; Returns: string }
      acquire_vessel: { Args: { p_vessel: string }; Returns: number }
      admin_activity: {
        Args: { p_before: number; p_limit: number }
        Returns: Json
      }
      admin_area_suggest: {
        Args: {
          p_east: number
          p_kind: string
          p_north: number
          p_region: string
          p_south: number
          p_spacing_m: number
          p_west: number
        }
        Returns: Json
      }
      admin_builder_cities:
        | { Args: Record<PropertyKey, never>; Returns: Json }
        | { Args: { p_region: string }; Returns: Json }
      admin_builder_city_save: {
        Args: { p_data: Json; p_region: string }
        Returns: undefined
      }
      admin_builder_city_status: {
        Args: { p_region: string; p_status: string }
        Returns: undefined
      }
      admin_cities: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_city_drafts: { Args: { p_region: string }; Returns: Json }
      admin_city_hunt: { Args: { p_id: string }; Returns: Json }
      admin_city_hunt_delete: {
        Args: { p_id: string; p_note?: string }
        Returns: undefined
      }
      admin_city_hunt_reset_mine: { Args: { p_id: string }; Returns: undefined }
      admin_city_hunt_save: {
        Args: {
          p_hunt: Json
          p_id: string
          p_note?: string
          p_quests: Json
          p_region: string
          p_status?: string
        }
        Returns: Json
      }
      admin_city_hunt_set_status: {
        Args: { p_id: string; p_note?: string; p_status: string }
        Returns: Json
      }
      admin_city_hunts: { Args: { p_region: string }; Returns: Json }
      admin_city_map: { Args: { p_region: string }; Returns: Json }
      admin_landmark_set: {
        Args: { p_id: string; p_landmark: Json; p_note?: string }
        Returns: number
      }
      admin_me: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_member_add: {
        Args: { p_email: string; p_role: string }
        Returns: undefined
      }
      admin_member_remove: { Args: { p_user: string }; Returns: undefined }
      admin_member_set_role: {
        Args: { p_role: string; p_user: string }
        Returns: undefined
      }
      admin_member_set_test_walk: {
        Args: { p_on: boolean; p_user: string }
        Returns: undefined
      }
      admin_members_list: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_organizer_add: { Args: { p_email: string }; Returns: undefined }
      admin_organizer_remove: { Args: { p_user: string }; Returns: undefined }
      admin_organizers_list: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_pack_abandon: { Args: { p_id: string }; Returns: undefined }
      admin_pack_begin: { Args: { p_idea: string }; Returns: string }
      admin_pack_publish: {
        Args: { p_id: string; p_target: Json }
        Returns: undefined
      }
      admin_pack_review: {
        Args: { p_approve: boolean; p_id: string; p_note?: string }
        Returns: undefined
      }
      admin_pack_submit: {
        Args: { p_id: string; p_motion: string }
        Returns: undefined
      }
      admin_place_set_status: {
        Args: {
          p_ids: string[]
          p_kind: string
          p_note?: string
          p_status: string
        }
        Returns: Json
      }
      admin_player_adjust_copies: {
        Args: {
          delta: number
          reason: string
          user_id: string
          vessel_id: string
        }
        Returns: Json
      }
      admin_private_hunt_answers: { Args: { p_id: string }; Returns: Json }
      admin_private_hunt_detail: { Args: { p_id: string }; Returns: Json }
      admin_private_hunt_visibility: {
        Args: { p_hidden: boolean; p_id: string }
        Returns: undefined
      }
      admin_private_hunts: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_question_bank: {
        Args: {
          p_city?: string
          p_cursor?: string
          p_located?: boolean
          p_status?: string
          p_type?: string
          p_used?: boolean
        }
        Returns: Json
      }
      admin_question_pool_list: {
        Args: { city: string; cursor?: string; filter?: string }
        Returns: Json
      }
      admin_question_pool_save: { Args: { payload: Json }; Returns: Json }
      admin_question_pool_set_status: {
        Args: { id: string; status: string }
        Returns: Json
      }
      admin_queue: { Args: { p_status: string }; Returns: Json }
      admin_queue_resolve: {
        Args: {
          p_decision: string
          p_id: string
          p_kind: string
          p_note: string
        }
        Returns: undefined
      }
      admin_rack_remove: {
        Args: { capsule_id: string; reason: string }
        Returns: Json
      }
      admin_set_spin_reward: {
        Args: { p_note?: string; p_wax_max: number; p_wax_min: number }
        Returns: Json
      }
      admin_spawn_place_add: {
        Args: { p_note?: string; p_region: string; p_vessel: string }
        Returns: Json
      }
      admin_spawn_place_remove: {
        Args: { p_note?: string; p_region: string; p_vessel: string }
        Returns: Json
      }
      admin_spawn_preview: { Args: { p_change: Json }; Returns: Json }
      admin_spawn_rule_set: {
        Args: {
          p_end_hour: number
          p_habitat: string
          p_md_end: string
          p_md_start: string
          p_note?: string
          p_rarity: string
          p_start_hour: number
          p_vessel: string
        }
        Returns: Json
      }
      admin_spawning: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_spot_add: {
        Args: {
          p_habitat: string
          p_lat: number
          p_lng: number
          p_note?: string
          p_region: string
          p_status?: string
        }
        Returns: Json
      }
      admin_spot_add_batch: {
        Args: {
          p_batch?: string
          p_items: Json
          p_note?: string
          p_region: string
          p_status?: string
        }
        Returns: Json
      }
      admin_spot_move: {
        Args: { p_id: string; p_lat: number; p_lng: number; p_note?: string }
        Returns: Json
      }
      admin_spot_set_visible: {
        Args: { p_id: string; p_note?: string; p_visible: boolean }
        Returns: Json
      }
      admin_starter_import: {
        Args: { p_pack: Json; p_region: string }
        Returns: number
      }
      admin_starter_review: {
        Args: { p_accept: boolean; p_ids: string[] }
        Returns: undefined
      }
      admin_sticker_tier_save: {
        Args: { p_city_id: string; p_colour: string; p_vessel_id: string }
        Returns: Json
      }
      admin_todays_hunt_calendar: {
        Args: { p_city: string; p_days: number; p_from: string }
        Returns: Json
      }
      admin_todays_hunt_set: {
        Args: {
          p_catch_count?: number
          p_city: string
          p_date: string
          p_location_lat?: number
          p_location_lng?: number
          p_name_en?: string
          p_name_zh?: string
          p_ordinal: number
          p_pool_id?: string
        }
        Returns: Json
      }
      admin_todays_hunt_swap: {
        Args: { p_a: number; p_b: number; p_city: string; p_date: string }
        Returns: Json
      }
      admin_undo: {
        Args: { p_action_id: number; p_note?: string }
        Returns: Json
      }
      admin_vessel_ideas: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_vessel_set_unlimited: {
        Args: { on: boolean; vessel_id: string }
        Returns: Json
      }
      admin_wave_config_set:
        | {
            Args: { p_copies_per_catch: number; p_note?: string }
            Returns: Json
          }
        | {
            Args: {
              p_common_weight: number
              p_nearby_target: number
              p_note?: string
              p_rare_weight: number
              p_spawn_chance: number
              p_uncommon_weight: number
            }
            Returns: Json
          }
      admin_wave_length_set: {
        Args: { p_minutes: number; p_note?: string }
        Returns: string
      }
      admin_waypost_add: {
        Args: {
          p_checked?: boolean
          p_kind?: string
          p_landmark?: Json
          p_lat: number
          p_lng: number
          p_name_en: string
          p_name_zh: string
          p_note?: string
          p_photo?: string
          p_photo_credit?: string
          p_region: string
          p_scene: string
          p_status?: string
        }
        Returns: Json
      }
      admin_waypost_add_batch: {
        Args: {
          p_batch?: string
          p_items: Json
          p_note?: string
          p_region: string
          p_status?: string
        }
        Returns: Json
      }
      admin_waypost_check: {
        Args: { p_id?: string; p_lat: number; p_lng: number; p_region: string }
        Returns: Json
      }
      admin_waypost_level_set: {
        Args: { p_items: Json; p_level: number; p_note?: string; p_xp: number }
        Returns: undefined
      }
      admin_waypost_levels: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_waypost_rack: {
        Args: { cursor?: Json; waypost_id: string }
        Returns: Json
      }
      admin_waypost_set_visible: {
        Args: { p_id: string; p_note?: string; p_visible: boolean }
        Returns: Json
      }
      admin_waypost_stats: { Args: { p_id: string }; Returns: Json }
      admin_waypost_update: {
        Args: {
          p_id: string
          p_lat?: number
          p_lng?: number
          p_name_en?: string
          p_name_zh?: string
          p_note?: string
          p_photo?: string
          p_photo_credit?: string
          p_scene?: string
        }
        Returns: Json
      }
      buy_sticker_pack: {
        Args: { p_city_id: string; p_request_id: string }
        Returns: Json
      }
      cancel_group_capsule: { Args: { p_id: string }; Returns: Json }
      city_hunt_check_in: {
        Args: {
          p_accuracy: number
          p_hunt: string
          p_lat: number
          p_lng: number
        }
        Returns: Json
      }
      city_hunt_finish: {
        Args: {
          p_accuracy: number
          p_hunt: string
          p_lat: number
          p_lng: number
        }
        Returns: Json
      }
      city_hunt_join: { Args: { p_hunt: string }; Returns: Json }
      city_hunt_list: { Args: { p_lat: number; p_lng: number }; Returns: Json }
      city_hunt_quest_attempt: { Args: { payload: Json }; Returns: Json }
      city_hunt_quests: { Args: { hunt_id: string }; Returns: Json }
      city_landmarks: {
        Args: { p_city: string }
        Returns: {
          id: string
          lat: number
          lng: number
          monument: Json
        }[]
      }
      city_puzzle_guess: {
        Args: { p_city: string; p_usd: number }
        Returns: Json
      }
      city_puzzle_today: { Args: Record<PropertyKey, never>; Returns: Json }
      corrupted_capsule_throw: {
        Args: {
          p_accuracy: number
          p_ball: string
          p_hit: boolean
          p_lat: number
          p_lng: number
          p_ring: number
          p_spawn: string
        }
        Returns: {
          attempts_left: number
          copies: number
          gold_balls: number
          is_new: boolean
          result: string
          stars: number
          vessel: string
          wax_balls: number
          xp_gained: number
        }[]
      }
      corrupted_fight_finish: {
        Args: {
          p_accuracy: number
          p_fight: string
          p_gold_used: number
          p_lat: number
          p_lng: number
          p_result: string
          p_wax_used: number
        }
        Returns: Json
      }
      corrupted_fight_start: {
        Args: {
          p_accuracy: number
          p_lat: number
          p_lng: number
          p_spawn: string
        }
        Returns: {
          attempts_left: number
          expires_at: string
          fight_id: string
          health: number
          max_health: number
        }[]
      }
      corrupted_nearby: {
        Args: { p_accuracy: number; p_lat: number; p_lng: number }
        Returns: Json
      }
      corrupted_throw: {
        Args: {
          p_accuracy: number
          p_ball: string
          p_hit: boolean
          p_lat: number
          p_lng: number
          p_ring: number
          p_spawn: string
        }
        Returns: {
          attempts_left: number
          copies: number
          gold_balls: number
          is_new: boolean
          result: string
          stars: number
          vessel: string
          wax_balls: number
          xp_gained: number
        }[]
      }
      create_group_capsule: {
        Args: {
          p_drawing?: string
          p_invited?: string[]
          p_message?: string
          p_name: string
          p_open_at: string
          p_photo?: string
          p_recipient_id?: string
          p_vessel: string
          p_voice_ms?: number
          p_voice_path?: string
          p_writing_deadline: string
        }
        Returns: Json
      }
      distance_m: {
        Args: { lat1: number; lat2: number; lng1: number; lng2: number }
        Returns: number
      }
      game_nearby: {
        Args: { p_accuracy: number; p_lat: number; p_lng: number }
        Returns: Json
      }
      game_state: {
        Args: Record<PropertyKey, never>
        Returns: {
          first_catch_bonus_available: boolean
          gold_balls: number
          level: number
          wax_balls: number
          xp: number
          xp_to_next: number
        }[]
      }
      group_capsule_invite_preview: { Args: { p_code: string }; Returns: Json }
      group_capsule_room: { Args: { p_id: string }; Returns: Json }
      hunt_check_in: {
        Args: {
          p_accuracy: number
          p_hunt: string
          p_lat: number
          p_lng: number
        }
        Returns: Json
      }
      hunt_close: { Args: { p_hunt: string }; Returns: undefined }
      hunt_create: { Args: { p_draft: Json }; Returns: Json }
      hunt_edit_state: { Args: { p_hunt: string }; Returns: Json }
      hunt_finish: {
        Args: {
          p_accuracy: number
          p_hunt: string
          p_lat: number
          p_lng: number
        }
        Returns: Json
      }
      hunt_join: { Args: { p_hunt: string }; Returns: Json }
      hunt_join_code: { Args: { p_code: string }; Returns: Json }
      hunt_leaderboard: { Args: { p_hunt: string }; Returns: Json }
      hunt_list: { Args: { p_lat: number; p_lng: number }; Returns: Json }
      hunt_mission_complete: {
        Args: {
          p_accuracy: number
          p_answer: string
          p_lat: number
          p_lng: number
          p_qr: string
          p_waypoint: string
        }
        Returns: Json
      }
      hunt_preview: { Args: { p_code: string }; Returns: Json }
      hunt_private_mine: { Args: Record<PropertyKey, never>; Returns: Json }
      hunt_publish: { Args: { p_hunt: string }; Returns: Json }
      hunt_report: { Args: { p_hunt: string }; Returns: undefined }
      hunt_review: { Args: { p_hunt: string }; Returns: Json }
      hunt_update: {
        Args: { p_draft: Json; p_hunt: string }
        Returns: undefined
      }
      hunt_waypoint_delete: { Args: { p_waypoint: string }; Returns: undefined }
      hunt_waypoint_save: {
        Args: { p_hunt: string; p_waypoint: Json }
        Returns: undefined
      }
      invite_group_capsule_friends: {
        Args: { p_id: string; p_invited: string[] }
        Returns: Json
      }
      invite_info: {
        Args: { p_code: string }
        Returns: {
          avatar: Json
          name: string
        }[]
      }
      join_group_capsule: { Args: { p_code: string }; Returns: Json }
      journey_builder_cities: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      landmark_finish:
        | {
            Args: {
              p_accuracy: number
              p_fight: string
              p_gold_used: number
              p_lat: number
              p_lng: number
              p_result: string
              p_wax_used: number
            }
            Returns: Json
          }
        | {
            Args: {
              p_accuracy: number
              p_cards: Json
              p_fight: string
              p_gold_used: number
              p_lat: number
              p_lng: number
              p_result: string
              p_wax_used: number
            }
            Returns: Json
          }
      landmark_hit: {
        Args: {
          p_accuracy: number
          p_attempt: string
          p_ball: string
          p_lat: number
          p_lng: number
          p_ring: number
        }
        Returns: {
          copies: number
          cracks: number
          expires_at: string
          gold_balls: number
          is_new: boolean
          pack: Json
          result: string
          stars: number
          vessel: string
          wax_balls: number
          xp_gained: number
        }[]
      }
      landmark_start: {
        Args: {
          p_accuracy: number
          p_lat: number
          p_lng: number
          p_waypost: string
        }
        Returns: {
          attempt_id: string
          cracks: number
          expires_at: string
          max_health: number
        }[]
      }
      leave_group_capsule: { Args: { p_id: string }; Returns: Json }
      list_group_capsules: { Args: Record<PropertyKey, never>; Returns: Json }
      mark_seen: { Args: { p_id: string }; Returns: undefined }
      my_collection: {
        Args: Record<PropertyKey, never>
        Returns: {
          acquired_at: string
          copies: number
          edition_no: number
          stars: number
          vessel: string
        }[]
      }
      my_hunts: { Args: Record<PropertyKey, never>; Returns: Json }
      my_passport: {
        Args: Record<PropertyKey, never>
        Returns: {
          city_en: string
          city_zh: string
          first_at: string
          how_earned: string
          landmark: string
          name_en: string
          name_zh: string
          place: string
          stamp: string
        }[]
      }
      my_test_walk: { Args: Record<PropertyKey, never>; Returns: boolean }
      open_capsule: {
        Args: {
          p_accuracy?: number
          p_id: string
          p_lat?: number
          p_lng?: number
        }
        Returns: {
          drawing: string
          gift_code: string
          message: string
          opened_at: string
          photo: string
          prediction: string
          verdict: boolean
          voice_ms: number
          voice_path: string
        }[]
      }
      open_group_capsule: { Args: { p_id: string }; Returns: Json }
      place_waypost_sticker: {
        Args: {
          p_accuracy: number
          p_city_id: string
          p_lat: number
          p_lng: number
          p_rotation: number
          p_vessel_id: string
          p_waypost_id: string
          p_x: number
          p_y: number
        }
        Returns: Json
      }
      player_vessel_packs: { Args: Record<PropertyKey, never>; Returns: Json }
      prediction_for_sender: {
        Args: { p_id: string }
        Returns: {
          prediction: string
          verdict: boolean
          verdict_at: string
        }[]
      }
      prediction_record: {
        Args: Record<PropertyKey, never>
        Returns: {
          capsule_id: string
          opened_at: string
          other: string
          prediction: string
          role: string
          sealed_at: string
          verdict: boolean
        }[]
      }
      private_hunt_admin_add: {
        Args: { p_hunt: string; p_user: string }
        Returns: undefined
      }
      private_hunt_admin_remove: {
        Args: { p_hunt: string; p_user: string }
        Returns: undefined
      }
      private_hunt_admins: {
        Args: { p_hunt: string }
        Returns: {
          added_at: string
          avatar: Json
          name: string
          user: string
        }[]
      }
      private_hunt_close: { Args: { p_hunt: string }; Returns: undefined }
      private_hunt_collect_reward: {
        Args: {
          p_accuracy?: number
          p_hunt: string
          p_lat?: number
          p_lng?: number
        }
        Returns: Json
      }
      private_hunt_create: { Args: { p_draft: Json }; Returns: Json }
      private_hunt_delete: { Args: { p_hunt: string }; Returns: undefined }
      private_hunt_edit_state: { Args: { p_hunt: string }; Returns: Json }
      private_hunt_join_code: { Args: { p_code: string }; Returns: Json }
      private_hunt_joined: { Args: Record<PropertyKey, never>; Returns: Json }
      private_hunt_leaderboard: { Args: { p_hunt: string }; Returns: Json }
      private_hunt_organized: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      private_hunt_preview: { Args: { p_code: string }; Returns: Json }
      private_hunt_publish: { Args: { p_hunt: string }; Returns: Json }
      private_hunt_quest_attempt: { Args: { payload: Json }; Returns: Json }
      private_hunt_quest_complete: {
        Args: {
          p_accuracy: number
          p_answer: string
          p_lat: number
          p_lng: number
          p_qr: string
          p_quest: string
        }
        Returns: Json
      }
      private_hunt_quest_delete: {
        Args: { p_quest: string }
        Returns: undefined
      }
      private_hunt_quest_save: {
        Args: { p_hunt: string; p_quest: Json }
        Returns: undefined
      }
      private_hunt_reorder: {
        Args: { p_hunt: string; p_order: string[] }
        Returns: undefined
      }
      private_hunt_report: { Args: { p_hunt: string }; Returns: undefined }
      private_hunt_reset: {
        Args: { p_hunt: string; p_user?: string }
        Returns: Json
      }
      private_hunt_review: { Args: { p_hunt: string }; Returns: Json }
      private_hunt_start: {
        Args: {
          p_accuracy: number
          p_hunt: string
          p_lat: number
          p_lng: number
        }
        Returns: Json
      }
      private_hunt_update: {
        Args: { p_draft: Json; p_hunt: string }
        Returns: undefined
      }
      public_capsule_drop: {
        Args: {
          p_accuracy: number
          p_drift_days: number
          p_hint: string
          p_lat: number
          p_lng: number
          p_message: string
          p_vessel: string
        }
        Returns: {
          available_at: string
          id: string
          spot_en: string
          spot_zh: string
        }[]
      }
      public_capsule_nearby: {
        Args: { p_accuracy: number; p_lat: number; p_lng: number }
        Returns: {
          available_at: string
          hint: string
          id: string
          lat: number
          lng: number
          returns: number
          sealed_at: string
          sender: Json
          spot_en: string
          spot_zh: string
          vessel: string
        }[]
      }
      public_capsule_pick_up: {
        Args: { p_accuracy: number; p_id: string; p_lat: number; p_lng: number }
        Returns: undefined
      }
      public_capsule_report: {
        Args: { p_id: string; p_reason: string }
        Returns: undefined
      }
      public_capsule_return: { Args: { p_id: string }; Returns: undefined }
      quest_dungeon_finish: { Args: { payload: Json }; Returns: Json }
      quest_dungeon_start: { Args: { payload: Json }; Returns: Json }
      rack_leave: {
        Args: {
          accuracy: number
          body: string
          hint: string
          lat: number
          lng: number
          lock_answer?: string
          lock_question?: string
          wait_days: number
          waypost_id: string
        }
        Returns: Json
      }
      rack_open: {
        Args: {
          accuracy: number
          answer?: string
          capsule_id: string
          lat: number
          lng: number
        }
        Returns: Json
      }
      read_my_group_capsule_page: { Args: { p_id: string }; Returns: Json }
      remove_group_capsule_writer: {
        Args: { p_id: string; p_writer_id: string }
        Returns: Json
      }
      route_attempt: {
        Args: { p_capsule: string; p_payload: Json }
        Returns: Json
      }
      route_pool_pick: {
        Args: {
          p_city: string
          p_exclude?: string[]
          p_lat: number
          p_lng: number
          p_type: string
        }
        Returns: Json
      }
      route_progress: { Args: { p_capsule: string }; Returns: Json }
      route_templates: { Args: { p_city: string }; Returns: Json }
      sea_nearby: {
        Args: { p_accuracy: number; p_lat: number; p_lng: number }
        Returns: {
          hint: string
          id: string
          lat: number
          lng: number
          returns: number
          sealed_at: string
          sender: Json
          shore_en: string
          shore_zh: string
          vessel: string
          washed_up_at: string
        }[]
      }
      sea_pick_up: {
        Args: { p_accuracy: number; p_id: string; p_lat: number; p_lng: number }
        Returns: undefined
      }
      sea_report: {
        Args: { p_id: string; p_reason: string }
        Returns: undefined
      }
      sea_return: { Args: { p_id: string }; Returns: undefined }
      sea_throw: {
        Args: {
          p_accuracy: number
          p_drift_days: number
          p_hint: string
          p_lat: number
          p_lng: number
          p_message: string
          p_vessel: string
        }
        Returns: {
          id: string
          shore_en: string
          shore_zh: string
          washes_up_at: string
        }[]
      }
      seal_group_capsule: { Args: { p_id: string }; Returns: Json }
      send_capsule:
        | {
            Args: {
              p_drawing?: string
              p_hint: string
              p_kind?: string
              p_message: string
              p_open_at: string
              p_photo?: string
              p_place?: string
              p_prediction?: string
              p_recipient: string
              p_route?: Json
              p_vessel: string
              p_voice?: string
              p_voice_ms?: number
            }
            Returns: string
          }
        | {
            Args: {
              p_drawing?: string
              p_hint: string
              p_kind?: string
              p_message: string
              p_open_at: string
              p_photo?: string
              p_place_lat: number
              p_place_lng: number
              p_place_name: string
              p_prediction?: string
              p_recipient: string
              p_vessel: string
              p_voice?: string
              p_voice_ms?: number
            }
            Returns: string
          }
      set_prediction_verdict: {
        Args: { p_id: string; p_verdict: boolean }
        Returns: undefined
      }
      sticker_catalogue: { Args: Record<PropertyKey, never>; Returns: Json }
      sticker_wallet: { Args: Record<PropertyKey, never>; Returns: Json }
      todays_hunt: { Args: { p_city: string }; Returns: Json }
      todays_hunt_attempt: {
        Args: { p_answer: Json; p_city: string; p_ordinal: number }
        Returns: Json
      }
      todays_hunt_friends: { Args: { p_city: string }; Returns: Json }
      vessel_stock: {
        Args: Record<PropertyKey, never>
        Returns: {
          copies: number
          remaining: number
          vessel: string
        }[]
      }
      waypost_level: { Args: { p_waypost: string }; Returns: Json }
      waypost_rack: {
        Args: { cursor?: Json; filter?: string; waypost_id: string }
        Returns: Json
      }
      waypost_spin: {
        Args: { p_accuracy: number; p_id: string; p_lat: number; p_lng: number }
        Returns: {
          cooldown_end: string
          gold_awarded: number
          gold_balls: number
          vessel_awarded: string
          wax_awarded: number
          wax_balls: number
          xp_gained: number
        }[]
      }
      waypost_sticker_board: {
        Args: {
          p_accuracy: number
          p_lat: number
          p_lng: number
          p_waypost_id: string
        }
        Returns: Json
      }
      waypost_sticker_counts: {
        Args: { p_waypost_ids: string[] }
        Returns: Json
      }
      write_group_capsule_page: {
        Args: {
          p_drawing?: string
          p_id: string
          p_message?: string
          p_photo?: string
          p_voice_ms?: number
          p_voice_path?: string
        }
        Returns: Json
      }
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
