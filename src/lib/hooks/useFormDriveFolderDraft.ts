import { UserContext } from "@/components/context/UserContext";
import { useCallback, useContext, useEffect, useState } from "react";
import { z } from "zod";

const folderDraftSchema = z.object({
  url: z.string().nullable(),
  attachmentScope: z.string().regex(/^[\w-]+$/),
});

type FolderDraft = z.infer<typeof folderDraftSchema>;

export const useFormDriveFolderDraft = (
  scope: string,
  savedUrl: string | null,
  isNew = false,
) => {
  const userId = useContext(UserContext)?.user.id;
  const key = "pracas:form-drive-draft:" + userId + ":" + scope;
  const [state, setState] = useState<{
    key: string;
    draft?: FolderDraft;
    committed?: string | null;
  }>();
  const current = state?.key === key ? state : undefined;
  const url =
    current?.draft ? current.draft.url
    : current?.committed !== undefined ? current.committed
    : savedUrl;

  useEffect(() => {
    let draft: FolderDraft | undefined;
    try {
      const encoded = localStorage.getItem(key);
      if (encoded) draft = folderDraftSchema.parse(JSON.parse(encoded));
    } catch {
      // A missing or unreadable draft leaves the saved link available.
    }
    setState({ key, draft });
  }, [key]);

  const attachmentScope =
    current?.draft?.attachmentScope ?? (isNew ? undefined : scope);
  const onSave = (url: string | null) => {
    const draft = {
      url,
      attachmentScope:
        attachmentScope ?? "location-draft-" + crypto.randomUUID(),
    };
    localStorage.setItem(key, JSON.stringify(draft));
    setState({ key, draft, committed: current?.committed });
    return draft.attachmentScope;
  };

  const clear = useCallback(
    (committed?: string | null) => {
      try {
        localStorage.removeItem(key);
      } catch {
        // The saved form still reflects the committed link if local storage is unavailable.
      } finally {
        setState((state) => ({
          key,
          committed:
            committed !== undefined ? committed
            : state?.key === key ? state.committed
            : undefined,
        }));
      }
    },
    [key],
  );

  return {
    url,
    clear,
    hasDraft: current?.draft !== undefined,
    control: { url, attachmentScope: attachmentScope ?? scope, onSave },
  };
};
