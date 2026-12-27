import { isAuthRetryableFetchError } from "@supabase/supabase-js";

import { getSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/**
 * Is this device still signed in? Asked by `<SessionWatch>`.
 *
 * 401 means a definite no, and sends the device to the login screen. Failing
 * to reach Supabase is a 503 instead: a network blip must not throw somebody
 * out halfway through a sale.
 */
export async function GET() {
  const headers = { "Cache-Control": "no-store" };

  const supabase = await createClient();
  const { error } = await supabase.auth.getUser();
  if (error && isAuthRetryableFetchError(error)) {
    return Response.json({ error: "Unavailable" }, { status: 503, headers });
  }

  const session = await getSession();
  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  }
  return Response.json({ ok: true }, { headers });
}
