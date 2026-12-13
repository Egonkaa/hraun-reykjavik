// Demo mode: the viewing form validates and thanks the visitor but stores nothing.
// On by default on Vercel, whose functions cannot keep files. Set VIEWING_DEMO=false
// there once a mail or CRM delivery is wired into src/pages/api/viewing.ts.
export function viewingDemo(): boolean {
  const v = process.env.VIEWING_DEMO;
  if (v !== undefined && v !== '') return /^(1|true|yes|on)$/i.test(v);
  return Boolean(process.env.VERCEL);
}
