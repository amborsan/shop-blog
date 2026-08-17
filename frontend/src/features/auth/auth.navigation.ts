const adminGroups = new Set(["ADMIN", "SHOP-MANAGER"]);

export function isAdminGroup(groupName: string): boolean {
  return adminGroups.has(groupName);
}

export function safeLoginRedirect(redirect: unknown): string {
  if (
    typeof redirect !== "string" ||
    !redirect.startsWith("/") ||
    redirect.startsWith("//") ||
    redirect.includes("\\")
  ) {
    return "/";
  }

  return redirect;
}
