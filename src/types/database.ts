export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type AppRole = "admin" | "user";
export type ContactType = "Contractors" | "Customers" | "Employees" | "Vendors";
export type ContactPersonPosition = "owner" | "designer" | "receptionist" | "accounting" | "installation";
export type PricingColumnDb = "House" | "Shop" | "Chicken barn" | "Prep" | "Miscellaneous";
export type InvoiceStatusDb = "unpaid" | "overdue" | "paid";
export type InvoiceBillingSourceDb = "catalogue" | "misc";
export type JobStatusDb = "scheduled" | "in_progress" | "completed";
export type JobBoardLocationDb = "available" | "queue" | "archive" | "deleted" | "crew";
export type QuoteStatusDb = "draft" | "sent" | "approved" | "lost";
export type CrewIdDb = "walls-1" | "walls-2" | "attic" | "prep" | "foam-1" | "foam-2" | "foam-3";

export type Profile = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  display_name: string;
  role: AppRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type ProfileRecord = Profile & Record<string, unknown>;

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRecord;
        Insert: {
          id: string;
          email: string;
          first_name?: string;
          last_name?: string;
          display_name?: string;
          role?: AppRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Update: {
          id?: string;
          email?: string;
          first_name?: string;
          last_name?: string;
          display_name?: string;
          role?: AppRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Relationships: [];
      };
      contacts: {
        Row: {
          id: string;
          name: string;
          email: string | null;
          phone: string | null;
          fax: string | null;
          address: string | null;
          date_of_birth: string | null;
          contact_type: ContactType;
          created_at: string;
          updated_at: string;
        } & Record<string, unknown>;
        Insert: {
          id?: string;
          name: string;
          email?: string | null;
          phone?: string | null;
          fax?: string | null;
          address?: string | null;
          date_of_birth?: string | null;
          contact_type?: ContactType;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Update: {
          id?: string;
          name?: string;
          email?: string | null;
          phone?: string | null;
          fax?: string | null;
          address?: string | null;
          date_of_birth?: string | null;
          contact_type?: ContactType;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Relationships: [];
      };
      contact_people: {
        Row: {
          id: string;
          contact_id: string;
          name: string;
          phone: string | null;
          email: string | null;
          positions: ContactPersonPosition[];
          created_at: string;
          updated_at: string;
        } & Record<string, unknown>;
        Insert: {
          id?: string;
          contact_id: string;
          name: string;
          phone?: string | null;
          email?: string | null;
          positions?: ContactPersonPosition[];
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Update: {
          id?: string;
          contact_id?: string;
          name?: string;
          phone?: string | null;
          email?: string | null;
          positions?: ContactPersonPosition[];
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Relationships: [];
      };
      employees: {
        Row: {
          id: string;
          first_name: string;
          last_name: string;
          display_name: string;
          job_title: string;
          is_active: boolean;
          is_salary: boolean;
          salary_cleared_dates: string[];
          created_at: string;
          updated_at: string;
        } & Record<string, unknown>;
        Insert: {
          id?: string;
          first_name?: string;
          last_name?: string;
          display_name?: string;
          job_title?: string;
          is_active?: boolean;
          is_salary?: boolean;
          salary_cleared_dates?: string[];
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Update: {
          id?: string;
          first_name?: string;
          last_name?: string;
          display_name?: string;
          job_title?: string;
          is_active?: boolean;
          is_salary?: boolean;
          salary_cleared_dates?: string[];
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Relationships: [];
      };
      time_clock_entries: {
        Row: {
          id: string;
          employee_id: string;
          clocked_in_at: string;
          clocked_out_at: string | null;
          created_at: string;
          updated_at: string;
        } & Record<string, unknown>;
        Insert: {
          id?: string;
          employee_id: string;
          clocked_in_at?: string;
          clocked_out_at?: string | null;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Update: {
          id?: string;
          employee_id?: string;
          clocked_in_at?: string;
          clocked_out_at?: string | null;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Relationships: [];
      };
      pricing_catalogue_items: {
        Row: {
          id: string;
          pricing_column: PricingColumnDb;
          description: string;
          price: number;
          sort_order: number;
          created_at: string;
          updated_at: string;
        } & Record<string, unknown>;
        Insert: {
          id?: string;
          pricing_column: PricingColumnDb;
          description: string;
          price: number;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Update: {
          id?: string;
          pricing_column?: PricingColumnDb;
          description?: string;
          price?: number;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Relationships: [];
      };
      invoices: {
        Row: {
          id: string;
          number: string;
          job_name: string;
          customer: string;
          address: string;
          amount: number;
          balance: number;
          due_on: string;
          status: InvoiceStatusDb;
          created_at: string;
          updated_at: string;
        } & Record<string, unknown>;
        Insert: {
          id?: string;
          number: string;
          job_name?: string;
          customer?: string;
          address?: string;
          amount?: number;
          balance?: number;
          due_on: string;
          status?: InvoiceStatusDb;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Update: {
          id?: string;
          number?: string;
          job_name?: string;
          customer?: string;
          address?: string;
          amount?: number;
          balance?: number;
          due_on?: string;
          status?: InvoiceStatusDb;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Relationships: [];
      };
      invoice_billing_items: {
        Row: {
          id: string;
          invoice_id: string;
          description: string;
          unit_price: number;
          qty: number | null;
          source: InvoiceBillingSourceDb;
          catalogue_item_id: string | null;
          locked: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        } & Record<string, unknown>;
        Insert: {
          id?: string;
          invoice_id: string;
          description: string;
          unit_price?: number;
          qty?: number | null;
          source?: InvoiceBillingSourceDb;
          catalogue_item_id?: string | null;
          locked?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Update: {
          id?: string;
          invoice_id?: string;
          description?: string;
          unit_price?: number;
          qty?: number | null;
          source?: InvoiceBillingSourceDb;
          catalogue_item_id?: string | null;
          locked?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Relationships: [];
      };
      invoice_payments: {
        Row: {
          id: string;
          invoice_id: string;
          payment_date: string;
          method: string;
          reference: string;
          amount: number;
          qb_synced: boolean;
          created_at: string;
          updated_at: string;
        } & Record<string, unknown>;
        Insert: {
          id?: string;
          invoice_id: string;
          payment_date: string;
          method?: string;
          reference?: string;
          amount: number;
          qb_synced?: boolean;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Update: {
          id?: string;
          invoice_id?: string;
          payment_date?: string;
          method?: string;
          reference?: string;
          amount?: number;
          qb_synced?: boolean;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Relationships: [];
      };
      invoice_credits: {
        Row: {
          id: string;
          invoice_id: string;
          credit_date: string;
          method: string;
          reference: string;
          amount: number;
          qb_synced: boolean;
          created_at: string;
          updated_at: string;
        } & Record<string, unknown>;
        Insert: {
          id?: string;
          invoice_id: string;
          credit_date: string;
          method?: string;
          reference?: string;
          amount: number;
          qb_synced?: boolean;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Update: {
          id?: string;
          invoice_id?: string;
          credit_date?: string;
          method?: string;
          reference?: string;
          amount?: number;
          qb_synced?: boolean;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Relationships: [];
      };
      jobs: {
        Row: {
          id: string;
          number: string;
          job_name: string;
          customer: string;
          address: string;
          amount: number;
          scheduled_on: string;
          status: JobStatusDb;
          board_location: JobBoardLocationDb;
          crew_id: CrewIdDb | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        } & Record<string, unknown>;
        Insert: {
          id?: string;
          number: string;
          job_name?: string;
          customer?: string;
          address?: string;
          amount?: number;
          scheduled_on: string;
          status?: JobStatusDb;
          board_location?: JobBoardLocationDb;
          crew_id?: CrewIdDb | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Update: {
          id?: string;
          number?: string;
          job_name?: string;
          customer?: string;
          address?: string;
          amount?: number;
          scheduled_on?: string;
          status?: JobStatusDb;
          board_location?: JobBoardLocationDb;
          crew_id?: CrewIdDb | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Relationships: [];
      };
      crew_member_placements: {
        Row: {
          id: string;
          employee_id: string;
          crew_id: CrewIdDb;
          sort_order: number;
          created_at: string;
          updated_at: string;
        } & Record<string, unknown>;
        Insert: {
          id?: string;
          employee_id: string;
          crew_id: CrewIdDb;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Update: {
          id?: string;
          employee_id?: string;
          crew_id?: CrewIdDb;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Relationships: [];
      };
      quotes: {
        Row: {
          id: string;
          number: string;
          job_name: string;
          customer: string;
          address: string;
          amount: number;
          status: QuoteStatusDb;
          created_at: string;
          updated_at: string;
        } & Record<string, unknown>;
        Insert: {
          id?: string;
          number: string;
          job_name?: string;
          customer?: string;
          address?: string;
          amount?: number;
          status?: QuoteStatusDb;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Update: {
          id?: string;
          number?: string;
          job_name?: string;
          customer?: string;
          address?: string;
          amount?: number;
          status?: QuoteStatusDb;
          created_at?: string;
          updated_at?: string;
        } & Record<string, unknown>;
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
    };
    Enums: {
      app_role: AppRole;
      contact_type: ContactType;
      contact_person_position: ContactPersonPosition;
      pricing_column: PricingColumnDb;
      invoice_status: InvoiceStatusDb;
      invoice_billing_source: InvoiceBillingSourceDb;
      job_status: JobStatusDb;
      job_board_location: JobBoardLocationDb;
      quote_status: QuoteStatusDb;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
