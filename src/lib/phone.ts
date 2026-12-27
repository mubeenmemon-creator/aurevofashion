// Pakistani mobile numbers: accepts 03XXXXXXXXX or +923XXXXXXXXX (spaces and dashes allowed) and returns +923XXXXXXXXX.
export function normalizePkPhone(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, "");
  const match = /^(?:\+92|0092|92|0)(3\d{9})$/.exec(digits);
  return match?.[1] ? `+92${match[1]}` : null;
}
