import { JobsterProvider } from "@/lib/useJobster";
import Jobster from "@/components/Jobster";
import { clerkConfigured } from "@/server/config";

export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <JobsterProvider withClerk={clerkConfigured()}>
      <Jobster />
    </JobsterProvider>
  );
}
