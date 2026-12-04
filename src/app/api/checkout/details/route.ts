import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createSessionClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * A signed-in customer's details from their latest order, to fill in checkout.
 * Row-level security limits the query to the customer's own orders.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ details: null }, { headers: { "Cache-Control": "no-store" } });
  const { data } = await (await createSessionClient())
    .from("orders")
    .select("email, name, address, fulfillment")
    .neq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const details = data
    ? { email: data.email, name: data.name, fulfillment: data.fulfillment === "pickup" ? "pickup" : "ship", address: data.address ?? {} }
    : { email: user.email ?? "", name: "", fulfillment: "ship", address: {} };
  return NextResponse.json({ details }, { headers: { "Cache-Control": "no-store" } });
}
