import { NextRequest, NextResponse } from "next/server";
import { requireRole, ForbiddenError } from "../../../../../lib/auth";
import { markTestDoneAndStartNextCycle } from "../../../../../lib/db/companies.repository";
import { uuidSchema, parseOrThrow, ValidationError } from "../../../../../lib/validation";
import { logAudit } from "../../../../../lib/audit";
import { getClientIp } from "../../../../../lib/rate-limit";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// POST /api/test-records/:companyId/mark-done
export async function POST(
  req: NextRequest,
  { params }: RouteContext
) {
  try {
    const { id } = await params;

    const admin = await requireRole("admin");
    const companyId = parseOrThrow(uuidSchema, id);

    const { testRecord } = await markTestDoneAndStartNextCycle(companyId);

    await logAudit({
      adminId: admin.id,
      adminPhone: admin.phone,
      action: "test_record.mark_done",
      entityType: "test_record",
      entityId: testRecord.id,
      metadata: {
        companyId,
        newTestDate: testRecord.testDate,
        cycleCount: testRecord.cycleCount,
      },
      ip: getClientIp(req),
    });

    return NextResponse.json({ testRecord });
  } catch (err: any) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { error: "احراز هویت نشده‌اید" },
        { status: 401 }
      );
    }

    if (err instanceof ForbiddenError) {
      return NextResponse.json(
        { error: err.message },
        { status: 403 }
      );
    }

    if (err instanceof ValidationError) {
      return NextResponse.json(
        { error: err.message },
        { status: 400 }
      );
    }

    console.error(err);

    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    );
  }
}
