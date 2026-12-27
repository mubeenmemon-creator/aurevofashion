// "Rs. 1,699"
export function formatRs(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString("en-US")}`;
}

// Removes control characters and angle brackets, and collapses runs of spaces.
export function cleanText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f<>]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}
