// Two errors, the conflict being one a caller tells apart
// oxlint-disable max-classes-per-file
// Third party imports
import type { JsonRpcSchema, ParamsOf, ResponseOf } from "@ogw_shared/utils/types.js";
import cloud_api_schemas, {
  type ProjectsInfoResponse,
  type ProjectsShareParams,
} from "@geode/cloud-api/cloud_api_typed_schemas.js";
import { appMode } from "@ogw_shared/app_mode";
import { useAPIStore } from "@ogw_front/stores/api";
import { useInfraStore } from "@ogw_front/stores/infra";

// Local imports
import {
  DOWNLOAD_FAILED,
  MAX_PROJECT_BYTES,
  downloadProjectFile,
  uploadProjectFile,
} from "@vease/utils/cloud_project_files";
import { projectBlob } from "@vease/utils/project_blob";
import { useAuth } from "./auth";

type CloudProject = ProjectsInfoResponse["project"];
type Member = Pick<ProjectsShareParams, "kind" | "id" | "level">;

const DESKTOP_WEB_APP_URL = "https://vease.geode-solutions.com";
const HTTP_CONFLICT = 409;
const SIGNED_OUT = "Sign in to use your cloud projects";
const EXPORT_FAILED = "The project could not be exported";
const DATA_CHANGED = "The open project changed while it was being saved. Save it again.";

// The message is the one to show the user. The status is the API's, when it answered
class CloudProjectError extends Error {
  public readonly status: number | undefined;

  public constructor(message: string, status?: number) {
    super(message);
    this.name = "CloudProjectError";
    this.status = status;
  }
}

class ProjectConflictError extends CloudProjectError {
  public constructor(message: string, status?: number) {
    super(message, status);
    this.name = "ProjectConflictError";
  }
}

// A failed request has the status of the response and its body in `data`. It is not kept as the
// Cause: it holds the request, so the token
function toCloudProjectError(error: unknown): CloudProjectError {
  const failure: { status?: unknown; data?: unknown } =
    typeof error === "object" && error !== null ? error : {};
  const status = typeof failure.status === "number" ? failure.status : undefined;
  const { data } = failure;
  const description =
    typeof data === "object" &&
    data !== null &&
    "description" in data &&
    typeof data.description === "string"
      ? data.description
      : "Could not reach the cloud projects service";
  const ErrorClass = status === HTTP_CONFLICT ? ProjectConflictError : CloudProjectError;
  return new ErrorClass(description, status);
}

async function exportedProject(): Promise<Blob> {
  try {
    return await projectBlob();
  } catch {
    // Without the cause: it holds the request, so the token of the microservices
    // oxlint-disable-next-line preserve-caught-error
    throw new Error(EXPORT_FAILED);
  }
}

// Whether the data to save is still the open one: the dataCheck of the cloud project store
type DataCheck = () => boolean;

interface UseCloudProjectsReturn {
  list: () => Promise<CloudProject[]>;
  info: (id: string) => Promise<CloudProject>;
  create: (name: string, isDataUnchanged: DataCheck) => Promise<CloudProject>;
  save: (id: string, baseVersion: number, isDataUnchanged: DataCheck) => Promise<CloudProject>;
  download: (id: string) => Promise<{ file: File; project: CloudProject }>;
  share: (id: string, member: Member) => Promise<CloudProject>;
  unshare: (id: string, member: Pick<Member, "kind" | "id">) => Promise<CloudProject>;
  transfer: (id: string, email: string) => Promise<CloudProject>;
  remove: (id: string) => Promise<void>;
  link: (id: string) => string;
}

// oxlint-disable-next-line max-lines-per-function
function useCloudProjects(): UseCloudProjectsReturn {
  const { isUserAuthenticated, user } = useAuth();
  const APIStore = useAPIStore();
  const infraStore = useInfraStore();
  const { projects } = cloud_api_schemas.cloud_api;

  function signedInUser(): NonNullable<typeof user.value> {
    if (!isUserAuthenticated.value || !user.value) {
      throw new Error(SIGNED_OUT);
    }
    return user.value;
  }

  // The token is read for each request: an upload can outlast it
  async function call<Schema extends JsonRpcSchema>(
    schema: Schema,
    params?: ParamsOf<Schema>,
  ): Promise<ResponseOf<Schema>> {
    const signedIn = signedInUser();
    try {
      const headers = { Authorization: `Bearer ${await signedIn.getIdToken()}` };
      return await APIStore.request({ schema, params, headers }, { skip_feedback_error: true });
    } catch (error) {
      throw toCloudProjectError(error);
    }
  }

  /* Gives up before sending anything when other data was opened during the export: it would replace
     the cloud project. Once exported, the data to send no longer changes */
  async function uploadOpenProject(isDataUnchanged: DataCheck): Promise<string> {
    signedInUser();
    const blob = await exportedProject();
    if (!isDataUnchanged()) {
      throw new Error(DATA_CHANGED);
    }
    if (blob.size > MAX_PROJECT_BYTES) {
      throw new Error("This project is larger than 200 MB");
    }
    const { url, uploadId, contentLengthRange } = await call(projects.upload);
    await uploadProjectFile(url, blob, contentLengthRange);
    return uploadId;
  }

  async function list(): Promise<CloudProject[]> {
    const response = await call(projects.list);
    return response.projects;
  }

  async function info(id: string): Promise<CloudProject> {
    const { project } = await call(projects.info, { projectId: id });
    return project;
  }

  async function create(name: string, isDataUnchanged: DataCheck): Promise<CloudProject> {
    const uploadId = await uploadOpenProject(isDataUnchanged);
    const { project } = await call(projects.create, { name, uploadId });
    return project;
  }

  async function save(
    id: string,
    baseVersion: number,
    isDataUnchanged: DataCheck,
  ): Promise<CloudProject> {
    const uploadId = await uploadOpenProject(isDataUnchanged);
    const { project } = await call(projects.save, { projectId: id, baseVersion, uploadId });
    return project;
  }

  // The file of a URL is gone when the project is saved in between: a new URL is then asked, once
  async function download(id: string): Promise<{ file: File; project: CloudProject }> {
    async function attempt(): Promise<{ file: File; project: CloudProject } | undefined> {
      const { url, project } = await call(projects.download, { projectId: id });
      const blob = await downloadProjectFile(url);
      return blob && { file: new File([blob], `${project.name}.vease`), project };
    }
    const downloaded = (await attempt()) ?? (await attempt());
    if (!downloaded) {
      throw new Error(DOWNLOAD_FAILED);
    }
    return downloaded;
  }

  async function share(id: string, member: Member): Promise<CloudProject> {
    // Only the fields of the route: it refuses any other
    const params = { projectId: id, kind: member.kind, id: member.id, level: member.level };
    const { project } = await call(projects.share, params);
    return project;
  }

  async function unshare(id: string, member: Pick<Member, "kind" | "id">): Promise<CloudProject> {
    // Only these two: a whole member has a level, which the route refuses
    const params = { projectId: id, kind: member.kind, id: member.id };
    const { project } = await call(projects.unshare, params);
    return project;
  }

  async function transfer(id: string, email: string): Promise<CloudProject> {
    const { project } = await call(projects.transfer, { projectId: id, email });
    return project;
  }

  async function remove(id: string): Promise<void> {
    await call(projects.delete, { projectId: id });
  }

  function link(id: string): string {
    const origin = infraStore.app_mode === appMode.DESKTOP ? DESKTOP_WEB_APP_URL : location.origin;
    return `${origin}/?project=${encodeURIComponent(id)}`;
  }

  return { list, info, create, save, download, share, unshare, transfer, remove, link };
}

export { CloudProjectError, DATA_CHANGED, ProjectConflictError, useCloudProjects };
export type { CloudProject, DataCheck, Member };
