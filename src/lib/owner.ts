// The store has one owner: the confirmed login whose email is the OWNER_EMAIL secret.
export function isOwnerEmail(email: string | null | undefined, confirmed: boolean, ownerEmail: string | null | undefined): boolean {
  const owner = ownerEmail?.trim().toLowerCase();
  if (!owner || !email || !confirmed) return false;
  return email.trim().toLowerCase() === owner;
}
