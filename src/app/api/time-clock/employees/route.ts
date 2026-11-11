import { jsonError, readFormPayload, requireApiUser } from "@/lib/api-route";
import { employeeDisplayName, mapTimeClockSchemaError } from "@/lib/time-clock";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const firstName = typeof payload.firstName === "string" ? payload.firstName.trim() : "";
  const lastName = typeof payload.lastName === "string" ? payload.lastName.trim() : "";
  const jobTitle = typeof payload.jobTitle === "string" ? payload.jobTitle.trim() : "";

  if (!firstName || !lastName) {
    return jsonError("First name and last name are required.");
  }

  const displayName = employeeDisplayName({
    first_name: firstName,
    last_name: lastName,
    display_name: "",
  });

  const { data, error } = await auth.supabase
    .from("employees")
    .insert({
      first_name: firstName,
      last_name: lastName,
      display_name: displayName,
      job_title: jobTitle,
      is_active: true,
    })
    .select("id")
    .maybeSingle();

  if (error) {
    return jsonError(mapTimeClockSchemaError(error.message));
  }

  return NextResponse.json({ ok: true, id: data && typeof data.id === "string" ? data.id : undefined });
}

export async function DELETE(request: Request) {
  const auth = await requireApiUser(request);
  if (auth.error || !auth.supabase) return auth.error;

  const { payload } = await readFormPayload(request);
  const employeeId = typeof payload.employeeId === "string" ? payload.employeeId.trim() : "";
  if (!employeeId) {
    return jsonError("Missing employee ID.");
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("employees").delete().eq("id", employeeId);
  if (error) {
    return jsonError(mapTimeClockSchemaError(error.message));
  }

  return NextResponse.json({ ok: true });
}
