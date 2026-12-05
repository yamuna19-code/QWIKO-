
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// ==========================================
// QWIKO - SUPABASE CONFIGURATION
// ==========================================

const SUPABASE_URL = "https://qjbwcmfdixvenssrmfcq.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_FJcKrCpaHw2eNwJfzhdBng_f7upNX_C";

// Create Supabase client
export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);
