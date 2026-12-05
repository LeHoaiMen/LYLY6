import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  try {
    const services = await prisma.service.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        description: true,
        unit: true,
        price: true,
      },
      orderBy: { price: "asc" },
    });
    return NextResponse.json({ services });
  } catch {
    return NextResponse.json({ error: "Lỗi tải bảng giá" }, { status: 500 });
  }
}
