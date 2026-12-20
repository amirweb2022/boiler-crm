
import { NextResponse } from "next/server";

import {
  certificateExists,
  isCertificateFile,
} from "../../../../lib/certificates/public";

import { downloadCertificate } from "../../../../lib/storage/certificates";

import { certificateUploadPdf } from "../../../../lib/certificates/upload-pdf";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: routePath } = await params;
    const filePath = routePath.join("/");

    if (
      routePath.length !== 2 ||
      routePath[0] !== "certificates" ||
      !isCertificateFile(routePath[1])
    ) {
      return NextResponse.json(
        { error: "Invalid certificate path" },
        { status: 400 }
      );
    }

    if (!(await certificateExists(routePath[1]))) {
      return NextResponse.json(
        { error: "Certificate unavailable" },
        { status: 503 }
      );
    }

    const certificate = await downloadCertificate(filePath);

    const pdf = await certificateUploadPdf(
      Buffer.from(certificate.body),
      certificate.contentType
    );

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "inline",
        "X-Frame-Options": "SAMEORIGIN",
        "Cache-Control": "private, max-age=300",
        "Content-Security-Policy": "frame-ancestors 'self'",
        "X-Robots-Tag": "noindex, nofollow",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (error: any) {
    if (
      error?.name === "NoSuchKey" ||
      error?.$metadata?.httpStatusCode === 404
    ) {
      return NextResponse.json(
        { error: "Certificate unavailable" },
        { status: 503 }
      );
    }

    console.error(error);

    return NextResponse.json(
      { error: "Certificate unavailable" },
      { status: 503 }
    );
  }
}
