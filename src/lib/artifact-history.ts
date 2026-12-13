import type { Artifact, ArtifactFile } from '../types/chat';

/**
 * Revision helpers shared by the streaming patch path and the explicit history action.
 * Keeping them pure makes version bumping testable without a React tree.
 */

/** Snapshots the previous bundle whenever an adapter sends an explicit version bump. */
export function applyArtifactPatch(
  existing: Artifact | undefined,
  patch: Artifact | undefined,
): Artifact | undefined {
  if (patch === undefined || existing === undefined || patch.id !== existing.id) return patch;

  const changed = patch.content !== existing.content || patch.files !== existing.files;
  if (patch.version <= existing.version || !changed) return patch;

  return {
    ...patch,
    ...(patch.previousContent === undefined ? { previousContent: existing.content } : {}),
    ...(existing.files !== undefined && patch.previousFiles === undefined
      ? { previousFiles: existing.files }
      : {}),
  };
}

/**
 * Produces the next revision of an artifact. `filePath` targets one file in a bundle;
 * without it the primary file is revised, which is exactly the old single-file behavior.
 */
export function revisionArtifact(
  previous: Artifact,
  newContent: string,
  newTitle?: string,
  filePath?: string,
): Artifact {
  const files = previous.files;
  const revisedFiles: ArtifactFile[] | undefined =
    files === undefined
      ? undefined
      : files.map((file) =>
          file.path === (filePath ?? files[0]?.path) ? { ...file, content: newContent } : file,
        );
  const primary = revisedFiles?.[0]?.content ?? newContent;

  return {
    ...previous,
    ...(newTitle !== undefined ? { title: newTitle } : {}),
    content: primary,
    previousContent: previous.content,
    version: previous.version + 1,
    createdAt: Date.now(),
    ...(revisedFiles !== undefined
      ? { files: revisedFiles, previousFiles: files }
      : {}),
  };
}
