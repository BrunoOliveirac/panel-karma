import { api } from "../client/axios";
import { Pagination } from "../interfaces/pagination";
import { Project } from "../models/project";

export interface ListProjectsParams {
  page?: number;
  pageSize?: number;
  query?: string;
  clientId?: string;
}

export class ProjectService {
  /**
   * Get paginated projects for the authenticated user.
   * @param params Page, page size, search query, and optional client filter.
   * @returns A paginated list of projects.
   */
  public getAllProjects = async (
    params: ListProjectsParams = {},
  ): Promise<Pagination<Project>> => {
    const { page = 1, pageSize = 10, query = "", clientId } = params;
    const response = await api.get<Pagination<Project>>("/projects/list", {
      params: {
        page,
        pageSize,
        query: query.trim() || undefined,
        clientId: clientId || undefined,
      },
    });
    return response.data;
  };

  /**
   * Get a single project by ID.
   * @param projectId Project ID.
   */
  public getProjectById = async (projectId: string): Promise<Project> => {
    const response = await api.get<Project>(`/projects/${projectId}`);
    return response.data;
  };

  /**
   * Get all active projects for the authenticated user.
   * @returns An array of projects.
   */
  public getAllActiveProjects = async (): Promise<Project[]> => {
    const projects = (await api.get<Project[]>("/projects/list-actives")).data;
    return projects;
  };

  /**
   * Create or update a project.
   * @param project The project to create or update.
   * @returns The id of the created or updated project.
   */
  public upsertProject = async (project: Project): Promise<string> => {
    const response = await api.post<string>("/projects/upsert", project);
    return response.data;
  };

  /**
   * Toggle the active status of a project.
   * @param projectId The ID of the project to toggle.
   */
  public toggleProjectActive = async (projectId: string): Promise<void> => {
    await api.patch(`/projects/toggle-active/${projectId}`);
  };

  /**
   * Delete a project.
   * @param projectId The ID of the project to delete.
   */
  public deleteProject = async (projectId: string): Promise<void> => {
    await api.delete(`/projects/delete/${projectId}`);
  };
}
