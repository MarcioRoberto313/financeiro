import { connection } from "next/server";
import { db } from "@/lib/db";

// "Despertador" do banco: o plano gratuito do Supabase pausa o projeto depois de
// ~7 dias sem uso, e aí o site inteiro dá erro. A Vercel chama esta rota uma vez
// por dia (ver vercel.json) e uma consulta leve mantém o banco ativo.
// O mesmo projeto Supabase guarda o app de Investimentos, que também fica protegido.
// Rota pública de propósito: não recebe parâmetros e não devolve nenhum dado.
export async function GET() {
  await connection(); // nunca pré-renderizar: precisa tocar o banco a cada chamada
  try {
    await db.user.count();
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
