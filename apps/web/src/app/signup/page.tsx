import { redirect } from "next/navigation";
import { getOptionalSession } from "@/lib/auth/server-auth";
import { SignupForm } from "./signup-form";

export default async function SignupPage() {
  const session = await getOptionalSession();

  if (session) {
    redirect("/");
  }

  return <SignupForm />;
}
