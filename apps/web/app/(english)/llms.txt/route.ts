import { reference } from "@/lib/references";
export const dynamic = "force-static";
export function GET() {
  return reference("en", false);
}
