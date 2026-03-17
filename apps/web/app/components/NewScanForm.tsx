"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

type ProjectOption = {
  id: string;
  name: string;
};

type NewScanFormProps = {
  projects: ProjectOption[];
};

export default function NewScanForm({ projects }: NewScanFormProps) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [newProjectName, setNewProjectName] = useState("");
  const [creatingProject, setCreatingProject] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createProjectIfNeeded(): Promise<string | undefined> {
    const trimmedName = newProjectName.trim();
    if (!trimmedName) {
      return projectId || undefined;
    }

    setCreatingProject(true);
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ name: trimmedName })
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? "Failed to create project");
      }

      const payload = (await response.json()) as { project: { id: string } };
      return payload.project.id;
    } finally {
      setCreatingProject(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSubmitting(true);
    setError(null);

    try {
      const resolvedProjectId = await createProjectIfNeeded();

      const response = await fetch("/api/scans", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          url,
          projectId: resolvedProjectId
        })
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? "Failed to create scan");
      }

      const payload = (await response.json()) as { scan: { id: string } };
      router.push(`/scan/${payload.scan.id}`);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to queue scan");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="scan-form-grid">
      <label className="field">
        <span>URL</span>
        <input
          className="input"
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
          }}
          type="url"
          placeholder="https://example.com"
          required
        />
      </label>

      <label className="field">
        <span>Select Project</span>
        <select
          className="input"
          value={projectId}
          onChange={(event) => {
            setProjectId(event.target.value);
          }}
          disabled={creatingProject}
        >
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Or Create New Project</span>
        <input
          className="input"
          value={newProjectName}
          onChange={(event) => {
            setNewProjectName(event.target.value);
          }}
          placeholder="Design system revamp"
        />
      </label>

      <button className="btn btn-strong" type="submit" disabled={submitting || creatingProject}>
        {submitting ? "Starting Scan..." : "Start Scan"}
      </button>

      {error ? <p className="error-text">{error}</p> : null}
    </form>
  );
}
