import { redirect } from "next/navigation";
import { esAdmin } from "@/lib/admin-auth";
import { FormularioAdmin } from "@/components/admin/formulario-admin";

export const metadata = { title: "Admin · Batopalooza" };

export default async function LoginAdmin() {
  if (await esAdmin()) redirect("/admin");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-8 px-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.28em] text-acento">
          Solo el host
        </p>
        <h1 className="titulo mt-3 text-5xl">Panel</h1>
      </div>
      <FormularioAdmin />
    </main>
  );
}
