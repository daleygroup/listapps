import { NextResponse, type NextRequest } from "next/server";
import { requireSupabase } from "@/lib/auth/supabase-server";

/** Opens a deal document through a 5-minute signed link, after RLS allows it. */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/trakkt/documents/[id]">,
) {
  const { id } = await params;
  const supabase = await requireSupabase();
  const { data: doc } = await supabase
    .from("transaction_documents")
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();
  if (!doc?.storage_path) {
    return new NextResponse("Not found", { status: 404 });
  }
  const { data, error } = await supabase.storage
    .from("transaction-documents")
    .createSignedUrl(doc.storage_path, 300);
  if (error || !data) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
