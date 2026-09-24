export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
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
  public: {
    Tables: {
      connections: {
        Row: {
          access_token: string | null
          expires_at: string | null
          external_username: string | null
          last_synced_at: string | null
          provider: Database["public"]["Enums"]["sync_source"]
          refresh_token: string | null
          status: Database["public"]["Enums"]["connection_status"]
          user_id: string
        }
        Insert: {
          access_token?: string | null
          expires_at?: string | null
          external_username?: string | null
          last_synced_at?: string | null
          provider: Database["public"]["Enums"]["sync_source"]
          refresh_token?: string | null
          status?: Database["public"]["Enums"]["connection_status"]
          user_id: string
        }
        Update: {
          access_token?: string | null
          expires_at?: string | null
          external_username?: string | null
          last_synced_at?: string | null
          provider?: Database["public"]["Enums"]["sync_source"]
          refresh_token?: string | null
          status?: Database["public"]["Enums"]["connection_status"]
          user_id?: string
        }
        Relationships: []
      }
      movies: {
        Row: {
          backdrop_path: string | null
          details_fetched_at: string | null
          directors: Json
          genres: Json
          imdb_id: string | null
          keywords: Json
          overview: string | null
          poster_path: string | null
          providers: Json
          providers_fetched_at: string | null
          rt_score: string | null
          runtime: number | null
          title: string
          tmdb_id: number
          top_cast: Json
          trailer_key: string | null
          year: number | null
        }
        Insert: {
          backdrop_path?: string | null
          details_fetched_at?: string | null
          directors?: Json
          genres?: Json
          imdb_id?: string | null
          keywords?: Json
          overview?: string | null
          poster_path?: string | null
          providers?: Json
          providers_fetched_at?: string | null
          rt_score?: string | null
          runtime?: number | null
          title: string
          tmdb_id: number
          top_cast?: Json
          trailer_key?: string | null
          year?: number | null
        }
        Update: {
          backdrop_path?: string | null
          details_fetched_at?: string | null
          directors?: Json
          genres?: Json
          imdb_id?: string | null
          keywords?: Json
          overview?: string | null
          poster_path?: string | null
          providers?: Json
          providers_fetched_at?: string | null
          rt_score?: string | null
          runtime?: number | null
          title?: string
          tmdb_id?: number
          top_cast?: Json
          trailer_key?: string | null
          year?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          is_guest: boolean
          letterboxd_username: string | null
          region: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          is_guest?: boolean
          letterboxd_username?: string | null
          region?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          is_guest?: boolean
          letterboxd_username?: string | null
          region?: string
        }
        Relationships: []
      }
      ratings: {
        Row: {
          liked: boolean
          rating: number
          source: Database["public"]["Enums"]["sync_source"]
          tmdb_id: number
          updated_at: string
          user_id: string
        }
        Insert: {
          liked?: boolean
          rating: number
          source?: Database["public"]["Enums"]["sync_source"]
          tmdb_id: number
          updated_at?: string
          user_id: string
        }
        Update: {
          liked?: boolean
          rating?: number
          source?: Database["public"]["Enums"]["sync_source"]
          tmdb_id?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      recommendations: {
        Row: {
          context: Json
          created_at: string
          feedback: Database["public"]["Enums"]["rec_feedback"] | null
          id: string
          reason: string | null
          tmdb_id: number
          user_id: string
        }
        Insert: {
          context?: Json
          created_at?: string
          feedback?: Database["public"]["Enums"]["rec_feedback"] | null
          id?: string
          reason?: string | null
          tmdb_id: number
          user_id: string
        }
        Update: {
          context?: Json
          created_at?: string
          feedback?: Database["public"]["Enums"]["rec_feedback"] | null
          id?: string
          reason?: string | null
          tmdb_id?: number
          user_id?: string
        }
        Relationships: []
      }
      room_deck: {
        Row: {
          position: number
          reason: string | null
          room_id: string
          tmdb_id: number
        }
        Insert: {
          position: number
          reason?: string | null
          room_id: string
          tmdb_id: number
        }
        Update: {
          position?: number
          reason?: string | null
          room_id?: string
          tmdb_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "room_deck_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      room_members: {
        Row: {
          joined_at: string
          nickname: string
          room_id: string
          user_id: string
        }
        Insert: {
          joined_at?: string
          nickname: string
          room_id: string
          user_id: string
        }
        Update: {
          joined_at?: string
          nickname?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_members_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      room_swipes: {
        Row: {
          room_id: string
          tmdb_id: number
          user_id: string
          yes: boolean
        }
        Insert: {
          room_id: string
          tmdb_id: number
          user_id: string
          yes: boolean
        }
        Update: {
          room_id?: string
          tmdb_id?: number
          user_id?: string
          yes?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "room_swipes_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      room_votes: {
        Row: {
          room_id: string
          tmdb_id: number
          user_id: string
        }
        Insert: {
          room_id: string
          tmdb_id: number
          user_id: string
        }
        Update: {
          room_id?: string
          tmdb_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_votes_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          host_id: string
          id: string
          settings: Json
          status: Database["public"]["Enums"]["room_status"]
          winner_tmdb_id: number | null
        }
        Insert: {
          code: string
          created_at?: string
          expires_at?: string
          host_id: string
          id?: string
          settings?: Json
          status?: Database["public"]["Enums"]["room_status"]
          winner_tmdb_id?: number | null
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          host_id?: string
          id?: string
          settings?: Json
          status?: Database["public"]["Enums"]["room_status"]
          winner_tmdb_id?: number | null
        }
        Relationships: []
      }
      sync_outbox: {
        Row: {
          action: Database["public"]["Enums"]["outbox_action"]
          attempts: number
          created_at: string
          id: string
          last_error: string | null
          next_attempt_at: string
          payload: Json
          provider: Database["public"]["Enums"]["sync_source"]
          status: Database["public"]["Enums"]["outbox_status"]
          user_id: string
        }
        Insert: {
          action: Database["public"]["Enums"]["outbox_action"]
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          payload?: Json
          provider: Database["public"]["Enums"]["sync_source"]
          status?: Database["public"]["Enums"]["outbox_status"]
          user_id: string
        }
        Update: {
          action?: Database["public"]["Enums"]["outbox_action"]
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          payload?: Json
          provider?: Database["public"]["Enums"]["sync_source"]
          status?: Database["public"]["Enums"]["outbox_status"]
          user_id?: string
        }
        Relationships: []
      }
      watches: {
        Row: {
          external_id: string | null
          id: string
          source: Database["public"]["Enums"]["sync_source"]
          tmdb_id: number
          user_id: string
          watched_at: string
        }
        Insert: {
          external_id?: string | null
          id?: string
          source?: Database["public"]["Enums"]["sync_source"]
          tmdb_id: number
          user_id: string
          watched_at: string
        }
        Update: {
          external_id?: string | null
          id?: string
          source?: Database["public"]["Enums"]["sync_source"]
          tmdb_id?: number
          user_id?: string
          watched_at?: string
        }
        Relationships: []
      }
      watchlist: {
        Row: {
          added_at: string
          source: Database["public"]["Enums"]["sync_source"]
          tmdb_id: number
          user_id: string
        }
        Insert: {
          added_at?: string
          source?: Database["public"]["Enums"]["sync_source"]
          tmdb_id: number
          user_id: string
        }
        Update: {
          added_at?: string
          source?: Database["public"]["Enums"]["sync_source"]
          tmdb_id?: number
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      merge_guest: {
        Args: { p_guest: string; p_user: string }
        Returns: undefined
      }
      room_close_vote: { Args: { p_room_id: string }; Returns: undefined }
      room_create: {
        Args: { p_nickname: string; p_settings: Json }
        Returns: {
          code: string
          id: string
        }[]
      }
      room_join: {
        Args: { p_code: string; p_nickname: string }
        Returns: string
      }
      room_progress: {
        Args: { p_room_id: string }
        Returns: {
          nickname: string
          swiped: number
          user_id: string
        }[]
      }
      room_start_vote: {
        Args: { p_room_id: string }
        Returns: {
          tmdb_id: number
          yes_count: number
        }[]
      }
    }
    Enums: {
      connection_status: "active" | "needs_reauth" | "disconnected"
      outbox_action:
        | "rating_set"
        | "rating_removed"
        | "watched"
        | "watchlist_add"
        | "watchlist_remove"
      outbox_status: "pending" | "done" | "failed"
      rec_feedback: "saved" | "dismissed" | "watched"
      room_status: "lobby" | "swiping" | "voting" | "decided"
      sync_source: "app" | "trakt" | "simkl" | "letterboxd"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      connection_status: ["active", "needs_reauth", "disconnected"],
      outbox_action: [
        "rating_set",
        "rating_removed",
        "watched",
        "watchlist_add",
        "watchlist_remove",
      ],
      outbox_status: ["pending", "done", "failed"],
      rec_feedback: ["saved", "dismissed", "watched"],
      room_status: ["lobby", "swiping", "voting", "decided"],
      sync_source: ["app", "trakt", "simkl", "letterboxd"],
    },
  },
} as const

