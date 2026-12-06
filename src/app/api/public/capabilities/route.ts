import { NextResponse } from "next/server";
import {
  locationNonceReady,
  softDeleteReady,
} from "@/lib/db/soft-delete-compat";

/** Chỉ trả cờ năng lực (boolean) để UI không hiển thị thao tác khi DB chưa sẵn sàng. */
export async function GET() {
  const [softDelete, locationNonce] = await Promise.all([
    softDeleteReady(),
    locationNonceReady(),
  ]);
  return NextResponse.json({
    softDeleteReady: softDelete,
    locationNonceReady: locationNonce,
  });
}
