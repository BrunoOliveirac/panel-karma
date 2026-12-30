"use client";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { SpinnerButton } from "@/components/ui/spinner-button";
import { Switch } from "@/components/ui/switch";
import { Project } from "@/lib/models/project";
import { ModalInjectedProps } from "@/lib/providers/modal-provider";
import { useAllClientsQuery } from "@/lib/queries/clients.queries";
import { useUpsertProjectMutation } from "@/lib/queries/projects.queries";
import { upsertProjectValidator } from "@/lib/validators/upsert-project.validator";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Controller, useForm, UseFormReturn } from "react-hook-form";
import { toast } from "sonner";

interface UpsertForm {
  name: string;
  active: boolean;
  clientId: string;
}

export default function UpsertProject({
  project,
  closeModal,
  dismissModal,
}: { project?: Project } & ModalInjectedProps<boolean>) {
  const sharedT = useTranslations("shared");
  const t = useTranslations("upsert_project");
  const { data: clients = [], isLoading: loading } = useAllClientsQuery();
  const upsertMutation = useUpsertProjectMutation();
  const submitting = upsertMutation.isPending;

  const {
    control,
    setValue,
    handleSubmit,
  }: UseFormReturn<UpsertForm, unknown, UpsertForm> = useForm({
    resolver: zodResolver(upsertProjectValidator(useTranslations())),
    defaultValues: { name: "", active: true, clientId: "" },
    mode: "onChange",
  });

  useEffect(() => {
    if (!project) return;

    setValue("name", project.name);
    setValue("active", project.active);

    if (project.client) setValue("clientId", project.client.id);
  }, [project, setValue]);

  /**
   * Submit the form and create or update the project.
   * @param data The form data.
   */
  const onSubmit = async (data: UpsertForm) => {
    try {
      const projectData = { ...project, ...data, id: project?.id } as Project;
      const projectId = await upsertMutation.mutateAsync(projectData);
      const selectedClient = clients.find(
        (client) => client.id === data.clientId,
      );

      const upsertedProject: Project = {
        ...(project ?? {}),
        name: data.name,
        active: data.active,
        id: projectId,
        client: selectedClient ?? project?.client,
        createdAt: project?.createdAt ?? new Date().toISOString(),
      } as Project;

      toast.success(t(`project_${project ? "updated" : "created"}`));
      dismissModal(upsertedProject);
    } catch (error) {
      console.error(error);
      toast.error(t(`could_not_${project ? "update" : "create"}`));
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
    <section data-slot="upsert-project-modal">
      <p className="text-xl font-medium mb-8">{t("project_details")}</p>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Controller
          name="name"
          control={control}
          render={({ field, fieldState }) => (
            <Field>
              <FieldLabel>{sharedT("name")}</FieldLabel>

              <Input
                {...field}
                data-slot="upsert-project-name"
                data-invalid={fieldState.invalid}
                placeholder={sharedT("enter_name")}
              />

              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="clientId"
          control={control}
          render={({ field, fieldState }) => (
            <Field>
              <FieldLabel>{t("client")}</FieldLabel>

              <Select
                field={field}
                bindValue="id"
                items={clients}
                bindLabel="name"
                placeholder={t("select_client")}
                triggerDataSlot="upsert-project-client-trigger"
              />

              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="active"
          control={control}
          render={({ field }) => (
            <Field orientation="horizontal">
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
                data-slot="upsert-project-active"
              />

              <FieldLabel>{t("status")}</FieldLabel>
            </Field>
          )}
        />

        <div className="flex justify-end items-center gap-6 mt-8">
          <Field className="w-fit">
            <Button
              size="lg"
              type="button"
              disabled={submitting}
              onClick={() => closeModal()}
              data-slot="upsert-project-cancel"
              className="max-w-28 rounded bg-transparent text-black dark:text-white cursor-pointer hover:text-white dark:hover:text-black hover:bg-black dark:hover:bg-white"
            >
              {sharedT("cancel")}
            </Button>
          </Field>

          <Field className="w-fit">
            <SpinnerButton
              size="lg"
              type="submit"
              loading={submitting}
              dataSlot="upsert-project-save"
              className="max-w-28 rounded bg-transparent border border-primary/40 cursor-pointer not-hover:text-primary"
            >
              {sharedT("save")}
            </SpinnerButton>
          </Field>
        </div>
      </form>
    </section>
  );
}
