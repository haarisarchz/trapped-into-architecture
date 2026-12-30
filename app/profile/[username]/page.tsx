import { redirect } from "next/navigation";

export default async function ProfileUsernameRedirectPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  redirect(`/professionals/${username}`);
}
