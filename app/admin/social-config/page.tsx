import { redirect } from "next/navigation";

export default function SocialConfigRedirectPage() {
  redirect("/admin/growth?tab=social");
}
