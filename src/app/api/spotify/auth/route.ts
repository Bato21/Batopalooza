import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { esAdmin } from "@/lib/admin-auth";
import { urlAutorizacion } from "@/lib/spotify/servidor";
import { calcularRedirectUri } from "@/lib/spotify/redirect";

export async function GET(request: NextRequest) {
  if (!(await esAdmin())) {
    return NextResponse.redirect(new URL("/admin/login", request.nextUrl.origin));
  }

  const estado = randomBytes(16).toString("hex");

  const respuesta = NextResponse.redirect(
    urlAutorizacion(estado, calcularRedirectUri(request)),
  );

  respuesta.cookies.set("spotify_estado", estado, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  return respuesta;
}
