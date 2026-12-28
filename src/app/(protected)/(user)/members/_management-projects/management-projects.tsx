"use client";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { SpinnerButton } from "@/components/ui/spinner-button";
import { Member } from "@/lib/models/member";
import { ModalInjectedProps } from "@/lib/providers/modal-provider";
import {
  useManageMemberProjectsMutation,
  useMemberLinkedProjectsQuery,
} from "@/lib/queries/members.queries";
import { useActiveProjectsQuery } from "@/lib/queries/projects.queries";
import { cn } from "@/lib/utils/cn";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

export default function ManagementProjects({
  member,
  closeModal,
  dismissModal,
}: { member: Member } & ModalInjectedProps<boolean>) {
  const sharedT = useTranslations("shared");
  const t = useTranslations("management_projects");
  const [filter, setFilter] = useState("");
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[] | null>(
    null,
  );

  const {
    data: projects = [],
    isLoading: loadingProjects,
    isError: projectsError,
  } = useActiveProjectsQuery();
  const {
    data: initialSelectedProjectIds = [],
    isLoading: loadingLinked,
    isError: linkedError,
  } = useMemberLinkedProjectsQuery(member.id);
  const manageMutation = useManageMemberProjectsMutation(member.id);

  const loading = loadingProjects || loadingLinked;
  const submitting = manageMutation.isPending;
  const currentSelectedIds = selectedProjectIds ?? initialSelectedProjectIds;

  useEffect(() => {
    if (projectsError || linkedError) {
      toast.error(t("could_not_load"));
    }
  }, [projectsError, linkedError, t]);

  /**
   * Filter projects by name or client name using the search input.
   */
  const filteredProjects = useMemo(() => {
    const term = filter.trim().toLowerCase();
    if (!term) return projects;

    return projects.filter(
      (project) =>
        project.name.toLowerCase().includes(term) ||
        project.client?.name?.toLowerCase().includes(term),
    );
  }, [filter, projects]);

  /**
   * Add or remove a project from the current selection.
   * @param projectId The project to toggle.
   */
  const toggleProject = (projectId: string) => {
    setSelectedProjectIds((current) => {
      const base = current ?? initialSelectedProjectIds;
      return base.includes(projectId)
        ? base.filter((id) => id !== projectId)
        : [...base, projectId];
    });
  };

  /**
   * Persist the selected project assignments for the member.
   */
  const onSubmit = async () => {
    try {
      await manageMutation.mutateAsync({
        projectIds: currentSelectedIds,
        initialProjectIds: initialSelectedProjectIds,
      });

      toast.success(t("projects_updated"));
      dismissModal(true);
    } catch (error) {
      console.error(error);
      toast.error(t("could_not_update"));
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <section data-slot="management-projects-modal">
      <p className="text-xl font-medium mb-1">{t("manage_projects")}</p>
      <p className="text-sm text-muted-foreground mb-6">{member.name}</p>

      {!projects.length ? (
        <p className="text-sm text-muted-foreground">
          {t("projects_not_found")}
        </p>
      ) : (
        <>
          <Field className="mb-4">
            <Input
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder={t("filter_projects")}
              data-slot="management-projects-filter"
            />
          </Field>

          <ul className="max-h-80 overflow-auto space-y-2 pr-1">
            {!filteredProjects.length ? (
              <li className="py-4 text-center text-sm text-muted-foreground">
                {t("projects_not_found")}
              </li>
            ) : (
              filteredProjects.map((project) => {
                const isSelected = currentSelectedIds.includes(project.id);

                return (
                  <li key={project.id}>
                    <button
                      type="button"
                      data-selected={isSelected}
                      onClick={() => toggleProject(project.id)}
                      data-slot={`management-projects-card-${project.id}`}
                      className={cn(
                        "flex w-full items-center gap-4 rounded-lg px-4 py-3 text-start transition-colors cursor-pointer border border-primary/50",
                        "hover:bg-primary/20",
                        isSelected && "bg-primary/10 hover:bg-primary/15",
                      )}
                    >
                      <div
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors border-primary bg-primary/50",
                          isSelected
                            ? "text-primary-foreground"
                            : "bg-transparent",
                        )}
                      >
                        {isSelected ? <Check className="size-3" /> : null}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate">{project.name}</p>

                        {project.client?.name ? (
                          <p className="text-sm text-muted-foreground truncate">
                            {project.client.name}
                          </p>
                        ) : null}
                      </div>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </>
      )}

      <div className="flex justify-end items-center gap-6 mt-8">
        <Field className="w-fit">
          <Button
            size="lg"
            type="button"
            disabled={submitting}
            onClick={() => closeModal()}
            data-slot="management-projects-cancel"
            className="max-w-28 rounded bg-transparent text-black dark:text-white cursor-pointer hover:text-white dark:hover:text-black hover:bg-black dark:hover:bg-white"
          >
            {sharedT("cancel")}
          </Button>
        </Field>

        <Field className="w-fit">
          <SpinnerButton
            size="lg"
            type="button"
            onClick={onSubmit}
            loading={submitting}
            dataSlot="management-projects-save"
            className="max-w-28 rounded bg-transparent border border-primary/40 cursor-pointer not-hover:text-primary"
          >
            {sharedT("save")}
          </SpinnerButton>
        </Field>
      </div>
    </section>
  );
}
