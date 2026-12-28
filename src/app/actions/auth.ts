"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { encrypt } from "@/lib/session";
import { authenticateCredentials } from "@/lib/services/authService";
import { ServiceError } from "@/lib/services/errors";

export async function loginUser(_prevState: unknown, formData: FormData) {
  const username = formData.get("username") as string;
  const password = formData.get("password") as string;

  if (!username || !password) {
    return { error: "Username and password are required." };
  }

  try {
    const user = await authenticateCredentials(username, password);

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const sessionToken = await encrypt({
      userId: user.id,
      username: user.username,
      name: user.name,
    });

    const cookieStore = await cookies();
    cookieStore.set("session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      expires: expiresAt,
      sameSite: "lax",
      path: "/",
    });
  } catch (err: unknown) {
    if (err instanceof ServiceError) {
      return { error: err.message };
    }
    console.error("Login server action error:", err);
    return { error: "An unexpected error occurred. Please try again." };
  }

  redirect("/welcome");
}

export async function logoutUser() {
  const cookieStore = await cookies();
  cookieStore.delete("session");
  redirect("/login");
}
