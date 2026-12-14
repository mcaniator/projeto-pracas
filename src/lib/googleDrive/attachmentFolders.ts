import { z } from "zod";

import {
  requestGoogleDriveAccessToken,
  selectGoogleDriveFolder,
} from "./picker";

const driveApiFilesUrl = "https://www.googleapis.com/drive/v3/files";
const folderMimeType = "application/vnd.google-apps.folder";
const driveIdPattern = /^[\w-]+$/;

export type GoogleDriveFolderReference = {
  id: string;
  resourceKey: string | null;
};

export class GoogleDriveAccessError extends Error {}

export type AttachmentFolderQuestion = { questionId: number; name: string };

const driveFolderSchema = z.object({
  id: z.string(),
  mimeType: z.string(),
  driveId: z.string().optional(),
  trashed: z.boolean().optional(),
  capabilities: z.object({ canAddChildren: z.boolean().optional() }).optional(),
});

const driveFolderLinkSchema = z.object({
  id: z.string(),
  resourceKey: z.string().optional(),
  webViewLink: z.string().optional(),
  appProperties: z
    .object({ pracasQuestionId: z.string().optional() })
    .optional(),
});

type DriveFolderLink = z.infer<typeof driveFolderLinkSchema>;

const driveFolderListSchema = z.object({
  files: z.array(driveFolderLinkSchema).optional(),
  nextPageToken: z.string().optional(),
});

const readDriveResponse = async <T>(
  response: Response,
  schema: z.ZodType<T>,
) => {
  const result = schema.safeParse(await response.json());
  if (!result.success) {
    throw new Error("O Google Drive retornou uma resposta inválida.");
  }
  return result.data;
};

export const getGoogleDriveFolderReference = (
  url: URL,
): GoogleDriveFolderReference | null => {
  if (url.origin !== "https://drive.google.com") return null;

  const folderPath = url.pathname.match(
    /^\/drive\/(?:u\/\d+\/)?folders\/([\w-]+)\/?$/,
  );
  const id =
    folderPath?.[1] ??
    (url.pathname === "/open" ? url.searchParams.get("id") : null);
  if (!id || !driveIdPattern.test(id)) return null;

  const resourceKey = url.searchParams.get("resourcekey");
  return {
    id,
    resourceKey:
      resourceKey && driveIdPattern.test(resourceKey) ? resourceKey : null,
  };
};

const getDriveResourceUrl = (
  fileId: string | null,
  params: Record<string, string>,
) => {
  const url = new URL(
    fileId ?
      `${driveApiFilesUrl}/${encodeURIComponent(fileId)}`
    : driveApiFilesUrl,
  );
  url.search = new URLSearchParams({
    supportsAllDrives: "true",
    ...params,
  }).toString();
  return url;
};

const getAttachmentFolderLink = (folder: DriveFolderLink) =>
  folder.webViewLink ||
  `https://drive.google.com/drive/folders/${encodeURIComponent(folder.id)}`;

export const getWritableDriveFolder = async (
  accessToken: string,
  parent: GoogleDriveFolderReference,
) => {
  const headers = new Headers({ Authorization: `Bearer ${accessToken}` });
  if (parent.resourceKey) {
    headers.set(
      "X-Goog-Drive-Resource-Keys",
      `${parent.id}/${parent.resourceKey}`,
    );
  }
  const parentUrl = getDriveResourceUrl(parent.id, {
    fields: "id,mimeType,driveId,trashed,capabilities(canAddChildren)",
  });
  let parentResponse = await fetch(parentUrl, { headers });
  if (parentResponse.status === 403 || parentResponse.status === 404) {
    const selectedFolder = await selectGoogleDriveFolder(accessToken, {
      folderId: parent.id,
    }).catch((error: unknown) => {
      throw new GoogleDriveAccessError(
        error instanceof Error ?
          error.message
        : "Não foi possível autorizar o acesso à pasta.",
      );
    });
    if (!selectedFolder) return null;
    if (selectedFolder.resourceKey) {
      headers.set(
        "X-Goog-Drive-Resource-Keys",
        `${parent.id}/${selectedFolder.resourceKey}`,
      );
    }
    parentResponse = await fetch(parentUrl, { headers });
  }
  if ([401, 403, 404].includes(parentResponse.status)) {
    throw new GoogleDriveAccessError(
      "Não foi possível acessar a pasta com a conta Google selecionada.",
    );
  }
  if (!parentResponse.ok) {
    throw new Error("Não foi possível consultar a pasta no Google Drive.");
  }
  const folder = await readDriveResponse(parentResponse, driveFolderSchema);
  if (folder.mimeType !== folderMimeType || folder.trashed) {
    throw new Error("Selecione uma pasta ativa do Google Drive.");
  }
  if (!folder.capabilities?.canAddChildren) {
    throw new GoogleDriveAccessError(
      "A conta Google selecionada não pode adicionar itens a essa pasta.",
    );
  }

  return { folder, headers };
};

const createAttachmentSubfolders = async ({
  accessToken,
  parent,
  attachmentScope,
  questions,
  onPreparingSubfolders,
}: {
  accessToken: string;
  parent: GoogleDriveFolderReference;
  attachmentScope: string;
  questions: readonly AttachmentFolderQuestion[];
  onPreparingSubfolders: () => void;
}): Promise<Record<number, string> | null> => {
  const destination = await getWritableDriveFolder(accessToken, parent);
  if (!destination) return null;
  const { folder, headers } = destination;

  if (!driveIdPattern.test(attachmentScope)) {
    throw new Error("Identificador do preenchimento inválido.");
  }
  const scopeKey = attachmentScope;
  const legacyAssessmentId = /^assessment-(\d+)$/.exec(scopeKey)?.[1];
  const scopeFilter =
    "appProperties has { key='pracasSubmissionScope' and value='" +
    scopeKey +
    "' }";
  const listUrl = getDriveResourceUrl(null, {
    fields: "nextPageToken,files(id,webViewLink,appProperties)",
    includeItemsFromAllDrives: "true",
    pageSize: "100",
    q: [
      `'${parent.id}' in parents`,
      "trashed = false",
      `mimeType = '${folderMimeType}'`,
      legacyAssessmentId ?
        "(" +
        scopeFilter +
        " or appProperties has { key='pracasAssessmentId' and value='" +
        legacyAssessmentId +
        "' })"
      : scopeFilter,
    ].join(" and "),
    ...(folder.driveId ? { corpora: "drive", driveId: folder.driveId } : {}),
  });

  onPreparingSubfolders();

  const links: Record<number, string> = {};
  let pageToken: string | undefined;
  do {
    if (pageToken) listUrl.searchParams.set("pageToken", pageToken);
    const response = await fetch(listUrl, { headers });
    if (response.status === 401) {
      throw new GoogleDriveAccessError(
        "A autorização do Google Drive expirou.",
      );
    }
    if (!response.ok) {
      throw new Error(
        "Não foi possível verificar as subpastas já criadas no Google Drive.",
      );
    }
    const page = await readDriveResponse(response, driveFolderListSchema);
    for (const item of page.files ?? []) {
      const questionId = Number(item.appProperties?.pracasQuestionId);
      if (Number.isSafeInteger(questionId)) {
        links[questionId] ??= getAttachmentFolderLink(item);
      }
    }
    pageToken = page.nextPageToken;
  } while (pageToken);

  const createUrl = getDriveResourceUrl(null, { fields: "id,webViewLink" });
  const writeHeaders = new Headers(headers);
  writeHeaders.set("Content-Type", "application/json");
  const attachmentLinks: Record<number, string> = {};
  for (const { questionId, name } of questions) {
    if (!links[questionId]) {
      const response = await fetch(createUrl, {
        method: "POST",
        headers: writeHeaders,
        body: JSON.stringify({
          name: name.trim() || `Questão ${questionId}`,
          mimeType: folderMimeType,
          parents: [parent.id],
          appProperties: {
            pracasSubmissionScope: scopeKey,
            pracasQuestionId: String(questionId),
          },
        }),
      });
      if (response.status === 401) {
        throw new GoogleDriveAccessError(
          "A autorização do Google Drive expirou.",
        );
      }
      if (!response.ok) {
        throw new Error(
          `Não foi possível criar a subpasta da questão “${name}”. Tente novamente para concluir as pastas restantes.`,
        );
      }
      const createdFolder = await readDriveResponse(
        response,
        driveFolderLinkSchema,
      );
      links[questionId] = getAttachmentFolderLink(createdFolder);
    }
    attachmentLinks[questionId] = links[questionId];
  }

  return attachmentLinks;
};

type DriveFolderSource =
  | { type: "create"; name: string }
  | { type: "existing" }
  | { type: "link"; url: string; parent: GoogleDriveFolderReference };

const createDriveFolder = async (
  accessToken: string,
  name: string,
  parent: GoogleDriveFolderReference,
): Promise<DriveFolderLink | null> => {
  const destination = await getWritableDriveFolder(accessToken, parent);
  if (!destination) return null;
  const { headers } = destination;
  const fields = "id,webViewLink,resourceKey";
  headers.set("Content-Type", "application/json");
  const response = await fetch(getDriveResourceUrl(null, { fields }), {
    method: "POST",
    headers,
    body: JSON.stringify({
      name,
      mimeType: folderMimeType,
      parents: [parent.id],
    }),
  });
  if (!response.ok) {
    throw new Error(
      "Não foi possível criar a pasta dentro da pasta selecionada.",
    );
  }
  return readDriveResponse(response, driveFolderLinkSchema);
};

export const prepareFormDriveFolder = async ({
  source,
  userId,
  attachmentScope,
  questions,
  onFolderReady,
  onPreparingSubfolders,
}: {
  source: DriveFolderSource;
  userId: string;
  attachmentScope: string;
  questions: readonly AttachmentFolderQuestion[];
  onFolderReady: (url: string) => string | void | Promise<string | void>;
  onPreparingSubfolders: () => void;
}): Promise<Record<number, string> | null> => {
  const accessToken = await requestGoogleDriveAccessToken(userId).catch(
    (error: unknown) => {
      throw new GoogleDriveAccessError(
        error instanceof Error ?
          error.message
        : "Não foi possível conectar ao Google Drive.",
      );
    },
  );
  if (!accessToken) return null;

  let url: string;
  let parent: GoogleDriveFolderReference;
  if (source.type === "link") {
    ({ url, parent } = source);
  } else {
    const selection = await selectGoogleDriveFolder(accessToken, {
      title: source.type === "create" ? "Selecione a pasta pai" : undefined,
    });
    if (!selection) return null;

    const folder =
      source.type === "create" ?
        await createDriveFolder(accessToken, source.name, {
          id: selection.id,
          resourceKey: selection.resourceKey ?? null,
        })
      : selection;
    if (!folder) return null;

    const link =
      "webViewLink" in folder ? folder.webViewLink
      : "url" in folder ? folder.url
      : undefined;
    const folderUrl = new URL(
      getAttachmentFolderLink({ id: folder.id, webViewLink: link }),
    );
    if (folder.resourceKey)
      folderUrl.searchParams.set("resourcekey", folder.resourceKey);
    url = folderUrl.href;
    parent = { id: folder.id, resourceKey: folder.resourceKey ?? null };
  }

  const savedScope = await onFolderReady(url);

  return questions.length > 0 ?
      await createAttachmentSubfolders({
        accessToken,
        parent,
        attachmentScope: savedScope || attachmentScope,
        questions,
        onPreparingSubfolders,
      })
    : {};
};
