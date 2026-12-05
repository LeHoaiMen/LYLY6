import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "Ly Ly 6 API",
    timezone: "Asia/Ho_Chi_Minh",
  });
}
