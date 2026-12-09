// Shared Supabase client for every Read Easy Buy Easy page.
// Keep the public anon/publishable key here; never put a service_role key in browser code.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://hnqwdyrhhqgxcqjmgfoh.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_WaqdbyKHBe7B9PP-Nkef4w_sniIovAM";

export const supabase = window.rebSupabase || (window.rebSupabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: window.localStorage
    }
  }
));
