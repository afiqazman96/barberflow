import { redirectIfSignedIn } from "@/lib/auth/session";

import { PlatformLoginForm } from "./login-form";

export default async function PlatformLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ ended?: string }>;
}) {
  await redirectIfSignedIn();

  const { ended } = await searchParams;

  return <PlatformLoginForm ended={ended === "1"} />;
}
