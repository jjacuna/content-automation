import { redirect } from "next/navigation";
import ContentEngineApp from "@/components/content-engine-app";
import { getCurrentUser } from "@/lib/auth";
import { getDataPersistenceMode, getWorkspaceState } from "@/lib/data";
import { isAuthRequired } from "@/lib/security";
import type { WorkspaceView } from "@/lib/types";

export default async function WorkspacePage({ view }: { view: WorkspaceView }) {
  const user = await getCurrentUser();

  if (isAuthRequired() && !user) {
    redirect("/login");
  }

  const state = await getWorkspaceState(user?.workspaceId || "demo-workspace");
  return <ContentEngineApp initialState={state} persistenceMode={getDataPersistenceMode()} user={user} view={view} />;
}
