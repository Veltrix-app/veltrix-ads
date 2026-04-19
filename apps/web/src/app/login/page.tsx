import { redirect } from "next/navigation";
import { getOptionalSession } from "@/lib/auth/server-auth";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const session = await getOptionalSession();

  if (session) {
    redirect("/");
  }

  return <LoginForm />;
}
