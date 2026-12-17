/**
 * The database's tables as the app sees them (Supabase `Database` shape). The SQL is in
 * db/migrations/; keep the two in step (a later step can generate this with the Supabase
 * CLI once a project exists). One workspace = one brand; every brand-owned row carries
 * `workspace_id` and row-level security limits it to the workspace's members.
 */
import type { PlanId } from "@/lib/ecosystem/plans";
import type { ServiceId } from "@/lib/ecosystem/services";
import type { BusinessBotId } from "@/lib/bots/ids";

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type MemoryKind = "profile" | "strategy" | "voice" | "audience" | "decision" | "asset" | "note";
export type TaskStatus = "queued" | "running" | "awaiting_approval" | "done" | "failed" | "canceled";
export type StepStatus = "queued" | "running" | "awaiting_approval" | "approved" | "rejected" | "done" | "failed";
export type AgentName = "coordinator" | ServiceId;
export type SubscriptionStatus = "pending" | "trialing" | "active" | "past_due" | "canceled";
export type MemberRole = "owner" | "member";

type Table<Row, Required extends keyof Row = never> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

export type ProfileRow = { id: string; display_name: string | null; locale: "en" | "tr"; created_at: string };
export type WorkspaceRow = { id: string; brand_name: string | null; needs_name: boolean; sector: string | null; created_by: string | null; created_at: string };
export type MembershipRow = { workspace_id: string; user_id: string; role: MemberRole; created_at: string };
export type OnboardingSubmissionRow = {
  id: string;
  workspace_id: string;
  draft_version: number;
  choice_kind: "bundle" | "single" | "custom" | null;
  choice_id: string | null;
  site_type: string | null;
  design_style: string | null;
  brief: string | null;
  raw: Json;
  /** Who sent it through import_start_draft (null for the browser's own inserts). */
  submitted_by: string | null;
  /** import_start_draft's key: same user + same key = the same workspace. */
  idempotency_key: string | null;
  created_at: string;
};
export type SubscriptionRow = {
  id: string;
  workspace_id: string;
  /** A bundle, one service, or "custom" (a chosen set of services). */
  plan_id: PlanId | "custom";
  services: ServiceId[];
  status: SubscriptionStatus;
  provider: string | null;
  provider_ref: string | null;
  current_period_end: string | null;
  created_at: string;
};
export type BrandMemoryRow = {
  id: string;
  workspace_id: string;
  kind: MemoryKind;
  title: string;
  body: string;
  source: "customer" | "agent" | "team";
  created_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  superseded_by: string | null;
  created_at: string;
};
export type BrandFileRow = {
  id: string;
  workspace_id: string;
  /** In the private "brand-files" bucket, always under `<workspace_id>/`. */
  storage_path: string;
  mime_type: string | null;
  bytes: number | null;
  label: string | null;
  uploaded_by: string | null;
  created_at: string;
};
export type AgentTaskRow = {
  id: string;
  workspace_id: string;
  service_id: ServiceId;
  goal: string;
  status: TaskStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};
export type AgentStepRow = {
  id: string;
  task_id: string;
  workspace_id: string;
  agent: AgentName;
  status: StepStatus;
  input: Json | null;
  output: Json | null;
  needs_approval: boolean;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
};
export type DeliverableRow = {
  id: string;
  workspace_id: string;
  task_id: string | null;
  kind: string;
  title: string;
  content: Json | null;
  file_id: string | null;
  status: "draft" | "approved" | "published" | "archived";
  created_at: string;
};
export type AssistantMessageRow = {
  id: string;
  workspace_id: string;
  role: "user" | "assistant";
  content: string;
  task_id: string | null;
  created_by: string | null;
  created_at: string;
};
export type WorkspaceLimitsRow = {
  workspace_id: string;
  monthly_token_limit: number;
  monthly_cost_limit_usd: number;
  daily_task_limit: number;
  max_open_tasks: number;
  updated_at: string;
};
export type UsageEventRow = {
  id: string;
  workspace_id: string;
  task_id: string | null;
  step_id: string | null;
  provider: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  created_at: string;
};

/** Spend held for a model call in progress (0003; server only, never the browser). */
export type UsageReservationRow = {
  id: string;
  workspace_id: string;
  tokens: number;
  cost_usd: number;
  created_at: string;
  /** Stops counting after this (10 minutes); deleted an hour later. */
  expires_at: string;
};
/** Fixed-window counters (0003; server only). Keys are hashed before they get here. */
export type RateLimitHitRow = {
  bucket: string;
  key: string;
  window_start: string;
  expires_at: string;
  hits: number;
};
/** The contact form's messages (0003; written by the server, read by nobody in the browser). */
export type ContactMessageRow = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  topic: string;
  message: string;
  lang: "en" | "tr";
  ip_hash: string | null;
  created_at: string;
};

/** A business bot in a workspace (0004): the customer's setup answers and the engine's settings. */
export type BotInstallStatus = "setup" | "ready" | "testing" | "live" | "paused";
export type BotInstallRow = {
  id: string;
  workspace_id: string;
  bot: BusinessBotId;
  status: BotInstallStatus;
  answers: Json;
  settings: Json;
  lang: "en" | "tr";
  revision: number;
  engine_revision: number | null;
  engine_checked_at: string | null;
  engine_note: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

/** A file handed to a bot (0005): an uploaded invoice, its place, its fingerprint, the engine's result. */
export type BotDocumentStatus = "waiting" | "queued" | "reading" | "read" | "failed";
export type BotDocumentRow = {
  id: string;
  workspace_id: string;
  install_id: string;
  bot: BusinessBotId;
  storage_path: string;
  file_name: string;
  mime_type: string;
  bytes: number;
  sha256: string;
  status: BotDocumentStatus;
  result: Json | null;
  note: string | null;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
};

/** A brand's subscription to a bot package (0006): the free trial, then iyzico. */
export type BotSubscriptionStatus = "trialing" | "pending" | "active" | "past_due" | "suspended" | "canceled" | "expired";
export type BotSubscriptionRow = {
  id: string;
  workspace_id: string;
  offer: string;
  bots: BusinessBotId[];
  status: BotSubscriptionStatus;
  trial_ends_at: string | null;
  current_period_end: string | null;
  provider: "iyzico" | "manual" | null;
  provider_ref: string | null;
  customer_ref: string | null;
  started_by: string | null;
  synced_at: string | null;
  /** When the trial-ending e-mail was sent (0007); null until then. */
  trial_reminded_at: string | null;
  created_at: string;
  updated_at: string;
};
export type BillingTrialRow = { user_id: string; workspace_id: string; created_at: string };
export type BillingCheckoutRow = {
  id: string;
  workspace_id: string;
  user_id: string | null;
  offer: string;
  bots: BusinessBotId[];
  plan_ref: string;
  token: string;
  status: "open" | "completed" | "failed";
  expires_at: string;
  created_at: string;
  updated_at: string;
};

// The daily call list (0009, the team in 0011; docs/call-list.md): place IDs and our own notes only.
export type CallLeadStatus = "new" | "called" | "callback" | "interested" | "meeting" | "customer" | "lost" | "closed" | "no_phone" | "refused";
export type CallOutcome = "no_answer" | "busy" | "meeting_set" | "no" | "do_not_call" | "customer" | "interested" | "callback" | "lost";
export type CallRole = "manager" | "caller" | "closer";
export type InternalStaffRow = { user_id: string; added_at: string; role: CallRole; display_name: string | null; active: boolean };
export type CallLeadRow = {
  place_id: string;
  province: string;
  category: string;
  found_at: string;
  status: CallLeadStatus;
  last_called_at: string | null;
  owner_id: string | null;
  closer_id: string | null;
  callback_at: string | null;
  handed_at: string | null;
};
export type CallLogRow = {
  id: number;
  place_id: string;
  called_at: string;
  outcome: CallOutcome;
  no_reason: string | null;
  next_step: string | null;
  notes: string | null;
  created_by: string | null;
  role: CallRole | null;
  closer_id: string | null;
  callback_at: string | null;
  /** 0012: how long they talked (none for no answer / busy) */
  talk_seconds: number | null;
};
export type CallDiscoveryNoteRow = {
  id: number;
  place_id: string;
  noted_at: string;
  last_problem: string | null;
  current_solution: string | null;
  its_cost: string | null;
  last_stockout: string | null;
  how_orders_are_calculated: string | null;
  accounting_software: string | null;
  can_export_excel: "yes" | "no" | "unknown" | null;
  created_by: string | null;
};
export type PlacesApiUsageRow = { month: string; details_count: number };
export type CallScanProgressRow = { province: string; category: string; last_scanned_at: string | null; found: number; page_token: string | null };
export type CallDayRow = { day: string; user_id: string; picked_at: string; details_fetches: number };
export type CallDayListRow = { day: string; user_id: string; place_id: string; position: number };

export type Database = {
  public: {
    Tables: {
      profiles: Table<ProfileRow, "id">;
      workspaces: Table<WorkspaceRow>;
      memberships: Table<MembershipRow, "workspace_id" | "user_id">;
      onboarding_submissions: Table<OnboardingSubmissionRow, "workspace_id" | "draft_version" | "raw">;
      subscriptions: Table<SubscriptionRow, "workspace_id" | "plan_id">;
      brand_memory: Table<BrandMemoryRow, "workspace_id" | "kind" | "title" | "body">;
      brand_files: Table<BrandFileRow, "workspace_id" | "storage_path">;
      agent_tasks: Table<AgentTaskRow, "workspace_id" | "service_id" | "goal">;
      agent_steps: Table<AgentStepRow, "task_id" | "workspace_id" | "agent">;
      deliverables: Table<DeliverableRow, "workspace_id" | "kind" | "title">;
      assistant_messages: Table<AssistantMessageRow, "workspace_id" | "role" | "content">;
      workspace_limits: Table<WorkspaceLimitsRow, "workspace_id">;
      usage_events: Table<UsageEventRow, "workspace_id" | "provider" | "model">;
      usage_reservations: Table<UsageReservationRow, "workspace_id" | "tokens" | "cost_usd">;
      rate_limit_hits: Table<RateLimitHitRow, "bucket" | "key" | "window_start" | "expires_at">;
      contact_messages: Table<ContactMessageRow, "name" | "email" | "topic" | "message">;
      bot_installs: Table<BotInstallRow, "workspace_id" | "bot">;
      bot_documents: Table<BotDocumentRow, "workspace_id" | "install_id" | "bot" | "storage_path" | "file_name" | "mime_type" | "bytes" | "sha256">;
      bot_subscriptions: Table<BotSubscriptionRow, "workspace_id" | "offer" | "bots" | "status">;
      billing_trials: Table<BillingTrialRow, "user_id" | "workspace_id">;
      billing_checkouts: Table<BillingCheckoutRow, "workspace_id" | "offer" | "bots" | "plan_ref" | "token" | "expires_at">;
      internal_staff: Table<InternalStaffRow, "user_id">;
      call_leads: Table<CallLeadRow, "place_id" | "province" | "category">;
      call_logs: Table<CallLogRow, "place_id" | "outcome">;
      call_discovery_notes: Table<CallDiscoveryNoteRow, "place_id">;
      places_api_usage: Table<PlacesApiUsageRow, "month">;
      call_scan_progress: Table<CallScanProgressRow, "province" | "category">;
      call_days: Table<CallDayRow, "day" | "user_id">;
      call_day_list: Table<CallDayListRow, "day" | "user_id" | "place_id" | "position">;
    };
    Views: Record<string, never>;
    Functions: {
      is_member: { Args: { ws: string }; Returns: boolean };
      /** Server-side: creates a workspace with the caller as owner, default limits, in one transaction. */
      create_workspace: { Args: { p_brand_name: string | null; p_needs_name: boolean; p_sector: string | null }; Returns: string };
      /**
       * Browser (authenticated): the start flow's draft (StartDraft v1 + `lang`) becomes a
       * workspace, submission, pending subscription (services derived in SQL) and customer
       * memory, in one transaction. Same user + same key returns the same workspace id.
       * Invalid input: sqlstate 22023.
       */
      import_start_draft: { Args: { p_payload: Json; p_idempotency_key: string }; Returns: string };
      /** Server only. Raises 54000 'limit:tokens' | 'limit:cost' when the estimate does not fit. */
      reserve_usage: { Args: { p_workspace: string; p_tokens: number; p_cost: number }; Returns: string };
      /** Server only. Records the usage in the reservation's workspace and drops the reservation. */
      settle_usage: {
        Args: {
          p_reservation: string;
          p_provider: string;
          p_model: string;
          p_input: number;
          p_output: number;
          p_cost: number;
          p_task?: string | null;
          p_step?: string | null;
        };
        Returns: undefined;
      };
      /** Server only. */
      release_usage: { Args: { p_reservation: string }; Returns: undefined };
      /** Server only. True = allowed (fixed window per bucket + hashed key). */
      hit_rate_limit: { Args: { p_bucket: string; p_key: string; p_window_seconds: number; p_max: number }; Returns: boolean };
      /** Server only. Running tasks not updated for `p_older_than` (default 10 minutes) become failed; returns how many. */
      fail_stale_tasks: { Args: { p_workspace: string; p_older_than?: string }; Returns: number };
      /**
       * Server only (0004). Saves a bot's setup as a new revision; checks p_user's membership.
       * 42501 not a member, 22023 invalid or incomplete for a bot the engine runs.
       */
      save_bot_install: {
        Args: { p_user: string; p_workspace: string; p_bot: string; p_answers: Json; p_settings: Json; p_complete: boolean; p_lang: string };
        Returns: BotInstallRow;
      };
      /** Server only (0004). The bot engine's answer for one revision; false when it is stale. */
      /** Server only (0005). Records an upload; the same file (sha256) again returns the first row with duplicate = true. 22023 not set up. */
      add_bot_document: {
        Args: { p_user: string; p_workspace: string; p_bot: string; p_storage_path: string; p_file_name: string; p_mime_type: string; p_bytes: number; p_sha256: string };
        Returns: { document: BotDocumentRow; duplicate: boolean };
      };
      /** Server only (0005). The engine's progress for a document; a read one is never overwritten (false). */
      mark_bot_document: { Args: { p_document: string; p_status: BotDocumentStatus; p_result?: Json | null; p_note?: string | null }; Returns: boolean };
      /** Server only (0006). The 7-day free trial: one per person and per brand. */
      claim_trial_reminder: { Args: { p_subscription: string }; Returns: boolean };
      release_trial_reminder: { Args: { p_subscription: string }; Returns: undefined };
      start_bot_trial: { Args: { p_user: string; p_workspace: string; p_offer: string; p_bots: string[]; p_days: number }; Returns: BotSubscriptionRow };
      open_billing_checkout: {
        Args: { p_user: string; p_workspace: string; p_offer: string; p_bots: string[]; p_plan_ref: string; p_token: string; p_expires_at: string };
        Returns: BillingCheckoutRow;
      };
      /** Server only (0006). After iyzico's API confirmed the checkout; idempotent. */
      record_bot_subscription: {
        Args: { p_checkout: string; p_ref: string; p_customer_ref: string | null; p_status: Exclude<BotSubscriptionStatus, "trialing">; p_period_end: string | null };
        Returns: BotSubscriptionRow;
      };
      sync_bot_subscription: { Args: { p_ref: string; p_status: Exclude<BotSubscriptionStatus, "trialing">; p_period_end: string | null }; Returns: boolean };
      confirm_bot_engine: { Args: { p_install: string; p_revision: number; p_status: "testing" | "live" | "paused"; p_note?: string | null }; Returns: boolean };
      /** 0009/0011: active team members only; the log and the place's status together ("refused" is for good). */
      is_internal_staff: { Args: Record<string, never>; Returns: boolean };
      call_role: { Args: Record<string, never>; Returns: CallRole | null };
      record_call: {
        Args: {
          p_place: string;
          p_outcome: CallOutcome;
          p_no_reason?: string | null;
          p_next_step?: string | null;
          p_notes?: string | null;
          p_closer?: string | null;
          p_when?: string | null;
          p_talk_seconds?: number | null;
        };
        Returns: CallLeadStatus;
      };
      /** 0011: the manager's view of the team (with e-mails). */
      call_team: {
        Args: Record<string, never>;
        Returns: { user_id: string; email: string; display_name: string | null; role: CallRole; active: boolean; added_at: string }[];
      };
      call_team_names: { Args: Record<string, never>; Returns: { user_id: string; display_name: string; role: CallRole; active: boolean }[] };
      add_call_member: { Args: { p_email: string; p_role: CallRole; p_name?: string | null }; Returns: "added" | "no_account" };
      /** 0015: e-mails sent once about a brand's bots (service role only). */
      claim_bot_notice: { Args: { p_workspace: string; p_kind: "usage80" | "renewal"; p_period: string }; Returns: boolean };
      release_bot_notice: { Args: { p_workspace: string; p_kind: "usage80" | "renewal"; p_period: string }; Returns: undefined };
      /** 0014: the call team's manager opens brands' bots paid by hand. */
      is_call_manager: { Args: Record<string, never>; Returns: boolean };
      bot_access_brands: {
        Args: Record<string, never>;
        Returns: {
          workspace_id: string;
          brand_name: string | null;
          sector: string | null;
          created_at: string;
          owner_email: string | null;
          status: BotSubscriptionStatus | null;
          provider: "iyzico" | "manual" | null;
          offer: string | null;
          bots: string[] | null;
          trial_ends_at: string | null;
          current_period_end: string | null;
          note: string | null;
          installs: string[];
        }[];
      };
      grant_bot_access: {
        Args: { p_workspace: string; p_offer: string; p_bots: string[]; p_until: string; p_note: string | null };
        Returns: BotSubscriptionRow;
      };
      end_bot_access: { Args: { p_workspace: string }; Returns: boolean };
      /** 0013: everyone's counts since a day (Istanbul), most calls first; any active member. */
      call_leaderboard: {
        Args: { p_from: string };
        Returns: {
          user_id: string;
          display_name: string;
          role: CallRole;
          calls: number;
          reached: number;
          interested: number;
          meetings: number;
          won: number;
          talk_seconds: number;
        }[];
      };
      set_call_member: { Args: { p_user: string; p_role?: CallRole | null; p_name?: string | null; p_active?: boolean | null }; Returns: null };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
